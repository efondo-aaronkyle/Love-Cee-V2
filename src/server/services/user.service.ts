import "server-only";
import bcrypt from "bcryptjs";
import { and, asc, eq, isNull, like, ne, or } from "drizzle-orm";
import type {
  CreateUserInput,
  UpdateUserInput,
  UserListQuery,
} from "@/features/users/schemas";
import type { StaffUserItem, UserListResponse } from "@/features/users/types";
import { SYSTEM_ROLES } from "@/lib/permissions";
import { isSuperadmin, type AuthActor } from "@/server/auth/session";
import { getDb } from "@/server/db";
import { roles, sessions, users } from "@/server/db/schema";
import {
  ConflictError,
  ForbiddenError,
  NotFoundError,
  ValidationError,
} from "@/server/errors/app-error";
import { recordAuditLog } from "@/server/services/audit.service";

const BCRYPT_ROUNDS = 12;

/**
 * Explicit safe user columns — passwordHash is NEVER projected or serialized.
 */
const safeUserColumns = {
  id: users.id,
  fullName: users.fullName,
  username: users.username,
  email: users.email,
  roleId: roles.id,
  roleName: roles.name,
  roleDisplayName: roles.displayName,
  isActive: users.isActive,
  lastLoginAt: users.lastLoginAt,
  createdAt: users.createdAt,
};

function toStaffUserItem(row: {
  id: number;
  fullName: string;
  username: string;
  email: string;
  roleId: number;
  roleName: string;
  roleDisplayName: string;
  isActive: boolean;
  lastLoginAt: Date | null;
  createdAt: Date;
}): StaffUserItem {
  return {
    id: row.id,
    fullName: row.fullName,
    username: row.username,
    email: row.email,
    roleId: row.roleId,
    roleName: row.roleName,
    roleDisplayName: row.roleDisplayName,
    isActive: row.isActive,
    lastLoginAt: row.lastLoginAt ? row.lastLoginAt.toISOString() : null,
    createdAt: row.createdAt.toISOString(),
  };
}

export async function listUsers(
  query: UserListQuery,
): Promise<UserListResponse> {
  const db = getDb();
  const conditions = [];

  if (query.search) {
    const pattern = `%${query.search}%`;
    conditions.push(
      or(
        like(users.fullName, pattern),
        like(users.username, pattern),
        like(users.email, pattern),
      ),
    );
  }

  if (query.status === "active") {
    conditions.push(eq(users.isActive, true));
  } else if (query.status === "inactive") {
    conditions.push(eq(users.isActive, false));
  }

  const [rows, allUsers] = await Promise.all([
    db
      .select(safeUserColumns)
      .from(users)
      .innerJoin(roles, eq(users.roleId, roles.id))
      .where(conditions.length > 0 ? and(...conditions) : undefined)
      .orderBy(asc(roles.id), asc(users.fullName)),
    db.select({ isActive: users.isActive }).from(users),
  ]);

  let activeUsers = 0;
  let inactiveUsers = 0;
  for (const row of allUsers) {
    if (row.isActive) activeUsers += 1;
    else inactiveUsers += 1;
  }

  return {
    items: rows.map(toStaffUserItem),
    summary: {
      totalUsers: allUsers.length,
      activeUsers,
      inactiveUsers,
    },
  };
}

async function getSafeUserById(id: number): Promise<StaffUserItem> {
  const db = getDb();
  const [row] = await db
    .select(safeUserColumns)
    .from(users)
    .innerJoin(roles, eq(users.roleId, roles.id))
    .where(eq(users.id, id))
    .limit(1);

  if (!row) {
    throw new NotFoundError("Staff account not found");
  }

  return toStaffUserItem(row);
}

export async function createUser(
  input: CreateUserInput,
  actor: AuthActor,
  ipAddress: string | null,
): Promise<StaffUserItem> {
  const db = getDb();

  const [targetRole] = await db
    .select()
    .from(roles)
    .where(eq(roles.id, input.roleId))
    .limit(1);

  if (!targetRole) {
    throw new ValidationError("Selected role does not exist", {
      roleId: ["Select a valid role"],
    });
  }

  // Privilege escalation guard: only superadmins may create superadmin accounts.
  if (targetRole.name === SYSTEM_ROLES.SUPERADMIN && !isSuperadmin(actor)) {
    throw new ForbiddenError(
      "Only a Super Admin can assign the Super Admin role",
    );
  }

  const passwordHash = await bcrypt.hash(input.password, BCRYPT_ROUNDS);

  const createdId = await db.transaction(async (tx) => {
    const [existing] = await tx
      .select({
        id: users.id,
        username: users.username,
        email: users.email,
      })
      .from(users)
      .where(
        or(eq(users.username, input.username), eq(users.email, input.email)),
      )
      .limit(1);

    if (existing) {
      if (existing.username === input.username) {
        throw new ConflictError(`Username "@${input.username}" is already taken`);
      }
      throw new ConflictError(`Email "${input.email}" is already registered`);
    }

    const [inserted] = await tx
      .insert(users)
      .values({
        roleId: input.roleId,
        fullName: input.fullName,
        username: input.username,
        email: input.email,
        passwordHash,
        isActive: true,
      })
      .$returningId();

    await recordAuditLog(tx, {
      userId: actor.id,
      module: "users",
      action: "create",
      entityId: inserted.id,
      summary: `Created staff account @${input.username} (${targetRole.displayName})`,
      metadata: {
        username: input.username,
        email: input.email,
        role: targetRole.name,
      },
      ipAddress,
    });

    return inserted.id;
  });

  return getSafeUserById(createdId);
}

export async function updateUser(
  targetId: number,
  input: UpdateUserInput,
  actor: AuthActor,
  ipAddress: string | null,
): Promise<StaffUserItem> {
  const db = getDb();

  const [existing] = await db
    .select({
      id: users.id,
      fullName: users.fullName,
      username: users.username,
      email: users.email,
      roleId: users.roleId,
      roleName: roles.name,
      isActive: users.isActive,
    })
    .from(users)
    .innerJoin(roles, eq(users.roleId, roles.id))
    .where(eq(users.id, targetId))
    .limit(1);

  if (!existing) {
    throw new NotFoundError("Staff account not found");
  }

  const [targetRole] = await db
    .select()
    .from(roles)
    .where(eq(roles.id, input.roleId))
    .limit(1);

  if (!targetRole) {
    throw new ValidationError("Selected role does not exist", {
      roleId: ["Select a valid role"],
    });
  }

  // Privilege escalation & self-lockout guards.
  if (
    (existing.roleName === SYSTEM_ROLES.SUPERADMIN ||
      targetRole.name === SYSTEM_ROLES.SUPERADMIN) &&
    !isSuperadmin(actor)
  ) {
    throw new ForbiddenError(
      "Only a Super Admin can modify Super Admin accounts or roles",
    );
  }

  if (targetId === actor.id && !input.isActive) {
    throw new ValidationError("You cannot deactivate your own active account");
  }

  if (targetId === actor.id && targetRole.id !== existing.roleId) {
    throw new ValidationError("You cannot change your own role");
  }

  const newPasswordHash = input.password
    ? await bcrypt.hash(input.password, BCRYPT_ROUNDS)
    : undefined;

  await db.transaction(async (tx) => {
    const [duplicate] = await tx
      .select({
        id: users.id,
        username: users.username,
        email: users.email,
      })
      .from(users)
      .where(
        and(
          ne(users.id, targetId),
          or(eq(users.username, input.username), eq(users.email, input.email)),
        ),
      )
      .limit(1);

    if (duplicate) {
      if (duplicate.username === input.username) {
        throw new ConflictError(`Username "@${input.username}" is already taken`);
      }
      throw new ConflictError(`Email "${input.email}" is already registered`);
    }

    await tx
      .update(users)
      .set({
        fullName: input.fullName,
        username: input.username,
        email: input.email,
        roleId: input.roleId,
        isActive: input.isActive,
        deletedAt: input.isActive ? null : new Date(),
        ...(newPasswordHash ? { passwordHash: newPasswordHash } : {}),
      })
      .where(eq(users.id, targetId));

    // Immediately revoke all active sessions if account is deactivated.
    if (!input.isActive) {
      await tx
        .update(sessions)
        .set({ revokedAt: new Date() })
        .where(
          and(eq(sessions.userId, targetId), isNull(sessions.revokedAt)),
        );
    }

    await recordAuditLog(tx, {
      userId: actor.id,
      module: "users",
      action: "update",
      entityId: targetId,
      summary: `Updated staff account @${input.username}`,
      metadata: {
        roleBefore: existing.roleName,
        roleAfter: targetRole.name,
        isActiveBefore: existing.isActive,
        isActiveAfter: input.isActive,
        passwordChanged: Boolean(newPasswordHash),
      },
      ipAddress,
    });
  });

  return getSafeUserById(targetId);
}

export async function deactivateUser(
  targetId: number,
  actor: AuthActor,
  ipAddress: string | null,
): Promise<StaffUserItem> {
  const db = getDb();

  if (targetId === actor.id) {
    throw new ValidationError("You cannot deactivate your own active account");
  }

  const [existing] = await db
    .select({
      id: users.id,
      username: users.username,
      roleName: roles.name,
      isActive: users.isActive,
    })
    .from(users)
    .innerJoin(roles, eq(users.roleId, roles.id))
    .where(eq(users.id, targetId))
    .limit(1);

  if (!existing) {
    throw new NotFoundError("Staff account not found");
  }

  if (existing.roleName === SYSTEM_ROLES.SUPERADMIN && !isSuperadmin(actor)) {
    throw new ForbiddenError("Only a Super Admin can deactivate a Super Admin");
  }

  await db.transaction(async (tx) => {
    const now = new Date();
    await tx
      .update(users)
      .set({ isActive: false, deletedAt: now })
      .where(eq(users.id, targetId));

    await tx
      .update(sessions)
      .set({ revokedAt: now })
      .where(and(eq(sessions.userId, targetId), isNull(sessions.revokedAt)));

    await recordAuditLog(tx, {
      userId: actor.id,
      module: "users",
      action: "deactivate",
      entityId: targetId,
      summary: `Deactivated staff account @${existing.username} and revoked sessions`,
      metadata: {
        username: existing.username,
        role: existing.roleName,
      },
      ipAddress,
    });
  });

  return getSafeUserById(targetId);
}
