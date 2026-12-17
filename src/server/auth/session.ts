import "server-only";
import { and, eq, gt, isNull } from "drizzle-orm";
import { cookies } from "next/headers";
import { getServerEnv } from "@/lib/env";
import {
  SYSTEM_ROLES,
  hasAnyPermission,
  hasPermission,
  isPermissionKey,
  type PermissionKey,
} from "@/lib/permissions";
import { getDb } from "@/server/db";
import {
  permissions,
  rolePermissions,
  roles,
  sessions,
  users,
} from "@/server/db/schema";
import { ForbiddenError, UnauthorizedError } from "@/server/errors/app-error";
import { SESSION_COOKIE_NAME } from "./cookies";
import { verifySessionToken } from "./jwt";

/**
 * Safe authenticated user DTO. Never contains password_hash or raw secrets.
 */
export interface AuthActor {
  id: number;
  sessionId: string;
  fullName: string;
  username: string;
  email: string;
  role: {
    id: number;
    name: string;
    displayName: string;
  };
  permissions: PermissionKey[];
}

export function isSuperadmin(actor: AuthActor): boolean {
  return actor.role.name === SYSTEM_ROLES.SUPERADMIN;
}

/**
 * Resolves the active authenticated actor against live DB session, user, and role-permission rows.
 * Returns null if unauthenticated, revoked, expired, or deactivated.
 */
export async function getCurrentActor(): Promise<AuthActor | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (!token) {
    return null;
  }

  const { JWT_SECRET } = getServerEnv();
  const payload = await verifySessionToken(token, JWT_SECRET);
  if (!payload) {
    return null;
  }

  const userId = Number(payload.sub);
  if (!Number.isSafeInteger(userId) || userId <= 0) {
    return null;
  }

  const db = getDb();
  const now = new Date();

  const [sessionRow] = await db
    .select({
      sessionId: sessions.id,
      userId: users.id,
      fullName: users.fullName,
      username: users.username,
      email: users.email,
      roleId: roles.id,
      roleName: roles.name,
      roleDisplayName: roles.displayName,
    })
    .from(sessions)
    .innerJoin(users, eq(sessions.userId, users.id))
    .innerJoin(roles, eq(users.roleId, roles.id))
    .where(
      and(
        eq(sessions.id, payload.jti),
        eq(sessions.userId, userId),
        isNull(sessions.revokedAt),
        gt(sessions.expiresAt, now),
        eq(users.isActive, true),
        isNull(users.deletedAt),
      ),
    )
    .limit(1);

  if (!sessionRow) {
    return null;
  }

  const permissionRows = await db
    .select({ key: permissions.key })
    .from(rolePermissions)
    .innerJoin(permissions, eq(rolePermissions.permissionId, permissions.id))
    .where(eq(rolePermissions.roleId, sessionRow.roleId));

  return {
    id: sessionRow.userId,
    sessionId: sessionRow.sessionId,
    fullName: sessionRow.fullName,
    username: sessionRow.username,
    email: sessionRow.email,
    role: {
      id: sessionRow.roleId,
      name: sessionRow.roleName,
      displayName: sessionRow.roleDisplayName,
    },
    permissions: permissionRows
      .map((row) => row.key)
      .filter(isPermissionKey),
  };
}

export async function requireAuth(): Promise<AuthActor> {
  const actor = await getCurrentActor();
  if (!actor) {
    throw new UnauthorizedError("Please sign in to continue");
  }
  return actor;
}

export async function requirePermission(
  permission: PermissionKey,
): Promise<AuthActor> {
  const actor = await requireAuth();
  if (!hasPermission(actor.permissions, permission)) {
    throw new ForbiddenError(
      `Missing required permission: ${permission}`,
    );
  }
  return actor;
}

export async function requireAnyPermission(
  required: readonly PermissionKey[],
): Promise<AuthActor> {
  const actor = await requireAuth();
  if (!hasAnyPermission(actor.permissions, required)) {
    throw new ForbiddenError(
      "You do not have permission to access this resource",
    );
  }
  return actor;
}
