import "server-only";
import { asc, eq, inArray, sql } from "drizzle-orm";
import type { CreateRoleInput, UpdateRoleInput } from "@/features/roles/schemas";
import type {
  PermissionCatalogItem,
  RoleItem,
  RolesAndPermissionsResponse,
} from "@/features/roles/types";
import {
  SYSTEM_ROLES,
  isPermissionKey,
  type PermissionKey,
} from "@/lib/permissions";
import { isSuperadmin, type AuthActor } from "@/server/auth/session";
import { getDb } from "@/server/db";
import { permissions, rolePermissions, roles, users } from "@/server/db/schema";
import {
  ConflictError,
  ForbiddenError,
  NotFoundError,
  ValidationError,
} from "@/server/errors/app-error";
import { recordAuditLog } from "@/server/services/audit.service";

function assertCanGrantPermissions(
  actor: AuthActor,
  requestedKeys: readonly PermissionKey[],
): void {
  if (isSuperadmin(actor)) return;

  const actorPerms = new Set<string>(actor.permissions);
  const unauthorized = requestedKeys.filter((key) => !actorPerms.has(key));
  if (unauthorized.length > 0) {
    throw new ForbiddenError(
      `Cannot grant permissions you do not possess: ${unauthorized.join(", ")}`,
    );
  }
}

export async function listRolesAndPermissions(): Promise<RolesAndPermissionsResponse> {
  const db = getDb();

  const [roleRows, permissionRows, mappingRows, userCountRows] =
    await Promise.all([
      db.select().from(roles).orderBy(asc(roles.id)),
      db
        .select()
        .from(permissions)
        .orderBy(asc(permissions.module), asc(permissions.key)),
      db.select().from(rolePermissions),
      db
        .select({
          roleId: users.roleId,
          cnt: sql<number>`count(*)`,
        })
        .from(users)
        .groupBy(users.roleId),
    ]);

  const permissionKeyById = new Map<number, PermissionKey>();
  const catalog: PermissionCatalogItem[] = [];

  for (const row of permissionRows) {
    if (!isPermissionKey(row.key)) continue;
    permissionKeyById.set(row.id, row.key);
    catalog.push({
      id: row.id,
      key: row.key,
      module: row.module,
      description: row.description,
    });
  }

  const permsByRoleId = new Map<number, PermissionKey[]>();
  for (const mapping of mappingRows) {
    const key = permissionKeyById.get(mapping.permissionId);
    if (!key) continue;
    const list = permsByRoleId.get(mapping.roleId) ?? [];
    list.push(key);
    permsByRoleId.set(mapping.roleId, list);
  }

  const countByRoleId = new Map<number, number>(
    userCountRows.map((row) => [row.roleId, Number(row.cnt)]),
  );

  const items: RoleItem[] = roleRows.map((role) => ({
    id: role.id,
    name: role.name,
    displayName: role.displayName,
    description: role.description,
    isSystem: role.isSystem,
    userCount: countByRoleId.get(role.id) ?? 0,
    permissionKeys: (permsByRoleId.get(role.id) ?? []).sort(),
    createdAt: role.createdAt.toISOString(),
  }));

  return { roles: items, permissions: catalog };
}

export async function createRole(
  input: CreateRoleInput,
  actor: AuthActor,
  ipAddress: string | null,
): Promise<RoleItem> {
  assertCanGrantPermissions(actor, input.permissionKeys);
  const db = getDb();

  const createdId = await db.transaction(async (tx) => {
    const [existing] = await tx
      .select({ id: roles.id })
      .from(roles)
      .where(eq(roles.name, input.name))
      .limit(1);

    if (existing) {
      throw new ConflictError(`Role key "${input.name}" already exists`);
    }

    const [inserted] = await tx
      .insert(roles)
      .values({
        name: input.name,
        displayName: input.displayName,
        description: input.description,
        isSystem: false,
      })
      .$returningId();

    const uniqueKeys = Array.from(new Set(input.permissionKeys));
    if (uniqueKeys.length > 0) {
      const permRows = await tx
        .select({ id: permissions.id })
        .from(permissions)
        .where(inArray(permissions.key, uniqueKeys));

      if (permRows.length > 0) {
        await tx.insert(rolePermissions).values(
          permRows.map((perm) => ({
            roleId: inserted.id,
            permissionId: perm.id,
          })),
        );
      }
    }

    await recordAuditLog(tx, {
      userId: actor.id,
      module: "roles",
      action: "create",
      entityId: inserted.id,
      summary: `Created role ${input.displayName} (${uniqueKeys.length} permissions)`,
      metadata: {
        name: input.name,
        permissionKeys: uniqueKeys,
      },
      ipAddress,
    });

    return inserted.id;
  });

  const { roles: allRoles } = await listRolesAndPermissions();
  const created = allRoles.find((r) => r.id === createdId);
  if (!created) {
    throw new NotFoundError("Created role not found");
  }
  return created;
}

export async function updateRole(
  roleId: number,
  input: UpdateRoleInput,
  actor: AuthActor,
  ipAddress: string | null,
): Promise<RoleItem> {
  const db = getDb();

  const [existing] = await db
    .select()
    .from(roles)
    .where(eq(roles.id, roleId))
    .limit(1);

  if (!existing) {
    throw new NotFoundError("Role not found");
  }

  if (existing.name === SYSTEM_ROLES.SUPERADMIN) {
    throw new ForbiddenError(
      "The Super Admin role always retains full permissions and cannot be modified",
    );
  }

  assertCanGrantPermissions(actor, input.permissionKeys);

  const uniqueKeys = Array.from(new Set(input.permissionKeys));

  await db.transaction(async (tx) => {
    await tx
      .update(roles)
      .set({
        displayName: input.displayName,
        description: input.description,
      })
      .where(eq(roles.id, roleId));

    await tx.delete(rolePermissions).where(eq(rolePermissions.roleId, roleId));

    if (uniqueKeys.length > 0) {
      const permRows = await tx
        .select({ id: permissions.id })
        .from(permissions)
        .where(inArray(permissions.key, uniqueKeys));

      if (permRows.length > 0) {
        await tx.insert(rolePermissions).values(
          permRows.map((perm) => ({
            roleId,
            permissionId: perm.id,
          })),
        );
      }
    }

    await recordAuditLog(tx, {
      userId: actor.id,
      module: "roles",
      action: "update",
      entityId: roleId,
      summary: `Updated role ${input.displayName} (${uniqueKeys.length} permissions)`,
      metadata: {
        roleName: existing.name,
        permissionKeys: uniqueKeys,
      },
      ipAddress,
    });
  });

  const { roles: allRoles } = await listRolesAndPermissions();
  const updated = allRoles.find((r) => r.id === roleId);
  if (!updated) {
    throw new NotFoundError("Role not found");
  }
  return updated;
}

export async function deleteRole(
  roleId: number,
  actor: AuthActor,
  ipAddress: string | null,
): Promise<void> {
  const db = getDb();

  const [existing] = await db
    .select()
    .from(roles)
    .where(eq(roles.id, roleId))
    .limit(1);

  if (!existing) {
    throw new NotFoundError("Role not found");
  }

  if (existing.isSystem) {
    throw new ForbiddenError("Built-in system roles cannot be deleted");
  }

  const [assignedUsers] = await db
    .select({ cnt: sql<number>`count(*)` })
    .from(users)
    .where(eq(users.roleId, roleId));

  if (Number(assignedUsers?.cnt ?? 0) > 0) {
    throw new ValidationError(
      "Reassign staff accounts away from this role before deleting it",
    );
  }

  await db.transaction(async (tx) => {
    await tx.delete(roles).where(eq(roles.id, roleId));

    await recordAuditLog(tx, {
      userId: actor.id,
      module: "roles",
      action: "delete",
      entityId: roleId,
      summary: `Deleted custom role ${existing.displayName} (${existing.name})`,
      metadata: {
        roleName: existing.name,
      },
      ipAddress,
    });
  });
}
