import "server-only";
import crypto from "node:crypto";
import bcrypt from "bcryptjs";
import { and, count, eq, isNull, or } from "drizzle-orm";
import { getServerEnv } from "@/lib/env";
import { isPermissionKey } from "@/lib/permissions";
import {
  SESSION_TTL_SECONDS,
  signMfaChallengeToken,
  signSessionToken,
} from "@/server/auth/jwt";
import type { AuthActor } from "@/server/auth/session";
import { getDb } from "@/server/db";
import {
  permissions,
  rolePermissions,
  roles,
  sessions,
  userPasskeys,
  users,
} from "@/server/db/schema";
import { UnauthorizedError } from "@/server/errors/app-error";
import { recordAuditLog } from "@/server/services/audit.service";

// Precomputed valid bcrypt hash used to equalize response time on unknown accounts.
const DUMMY_PASSWORD_HASH =
  "$2b$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy";

export interface LoginInput {
  identifier: string;
  password: string;
  ipAddress: string | null;
  userAgent: string | null;
}

export interface LoginSessionResult {
  mfaRequired: false;
  token: string;
  actor: AuthActor;
}

export interface LoginMfaChallengeResult {
  mfaRequired: true;
  challengeToken: string;
  methods: {
    totp: boolean;
    passkey: boolean;
  };
  userHint: {
    fullName: string;
    username: string;
  };
}

export type LoginResult = LoginSessionResult | LoginMfaChallengeResult;

export type LoginMethod = "password" | "totp" | "recovery_code" | "passkey";

/**
 * Creates a persisted DB session and signed JWT cookie payload for an active user.
 * Shared across password sign-in, 2-step MFA verification, and passwordless passkey sign-in.
 */
export async function issueSessionForUser(params: {
  userId: number;
  ipAddress: string | null;
  userAgent: string | null;
  loginMethod: LoginMethod;
}): Promise<LoginSessionResult> {
  const db = getDb();

  const [userRow] = await db
    .select({
      id: users.id,
      fullName: users.fullName,
      username: users.username,
      email: users.email,
      isActive: users.isActive,
      deletedAt: users.deletedAt,
      roleId: roles.id,
      roleName: roles.name,
      roleDisplayName: roles.displayName,
    })
    .from(users)
    .innerJoin(roles, eq(users.roleId, roles.id))
    .where(eq(users.id, params.userId))
    .limit(1);

  if (!userRow || !userRow.isActive || userRow.deletedAt !== null) {
    throw new UnauthorizedError("Account is inactive or unavailable");
  }

  const permissionRows = await db
    .select({ key: permissions.key })
    .from(rolePermissions)
    .innerJoin(permissions, eq(rolePermissions.permissionId, permissions.id))
    .where(eq(rolePermissions.roleId, userRow.roleId));

  const sessionId = crypto.randomUUID();
  const expiresAt = new Date(Date.now() + SESSION_TTL_SECONDS * 1000);
  const now = new Date();

  const summarySuffix =
    params.loginMethod === "password"
      ? ""
      : params.loginMethod === "passkey"
        ? " using a passkey"
        : params.loginMethod === "recovery_code"
          ? " using a backup code"
          : " with authenticator app";

  await db.transaction(async (tx) => {
    await tx.insert(sessions).values({
      id: sessionId,
      userId: userRow.id,
      expiresAt,
      ipAddress: params.ipAddress ? params.ipAddress.slice(0, 64) : null,
      userAgent: params.userAgent ? params.userAgent.slice(0, 255) : null,
    });

    await tx
      .update(users)
      .set({ lastLoginAt: now })
      .where(eq(users.id, userRow.id));

    await recordAuditLog(tx, {
      userId: userRow.id,
      module: "auth",
      action: "login",
      entityId: userRow.id,
      summary: `${userRow.username} signed in${summarySuffix}`,
      metadata: {
        role: userRow.roleName,
        sessionId,
        loginMethod: params.loginMethod,
      },
      ipAddress: params.ipAddress,
    });
  });

  const { JWT_SECRET } = getServerEnv();
  const token = await signSessionToken(
    {
      sub: String(userRow.id),
      jti: sessionId,
      role: userRow.roleName,
    },
    JWT_SECRET,
  );

  return {
    mfaRequired: false,
    token,
    actor: {
      id: userRow.id,
      sessionId,
      fullName: userRow.fullName,
      username: userRow.username,
      email: userRow.email,
      role: {
        id: userRow.roleId,
        name: userRow.roleName,
        displayName: userRow.roleDisplayName,
      },
      permissions: permissionRows
        .map((row) => row.key)
        .filter(isPermissionKey),
    },
  };
}

export async function loginWithCredentials(
  input: LoginInput,
): Promise<LoginResult> {
  const db = getDb();
  const normalizedIdentifier = input.identifier.trim().toLowerCase();

  const [userRow] = await db
    .select({
      id: users.id,
      fullName: users.fullName,
      username: users.username,
      email: users.email,
      passwordHash: users.passwordHash,
      totpEnabled: users.totpEnabled,
      isActive: users.isActive,
      deletedAt: users.deletedAt,
    })
    .from(users)
    .where(
      or(
        eq(users.username, normalizedIdentifier),
        eq(users.email, normalizedIdentifier),
      ),
    )
    .limit(1);

  const hashToVerify = userRow?.passwordHash ?? DUMMY_PASSWORD_HASH;
  const isPasswordValid = await bcrypt.compare(input.password, hashToVerify);

  if (
    !userRow ||
    !isPasswordValid ||
    !userRow.isActive ||
    userRow.deletedAt !== null
  ) {
    throw new UnauthorizedError("Invalid username/email or password");
  }

  const [passkeyCountRow] = await db
    .select({ total: count() })
    .from(userPasskeys)
    .where(eq(userPasskeys.userId, userRow.id));

  const hasPasskey = Number(passkeyCountRow?.total ?? 0) > 0;
  const hasTotp = userRow.totpEnabled;

  if (hasTotp || hasPasskey) {
    const { JWT_SECRET } = getServerEnv();
    const challengeToken = await signMfaChallengeToken(userRow.id, JWT_SECRET);

    return {
      mfaRequired: true,
      challengeToken,
      methods: {
        totp: hasTotp,
        passkey: hasPasskey,
      },
      userHint: {
        fullName: userRow.fullName,
        username: userRow.username,
      },
    };
  }

  return issueSessionForUser({
    userId: userRow.id,
    ipAddress: input.ipAddress,
    userAgent: input.userAgent,
    loginMethod: "password",
  });
}

export async function logoutSession(
  actor: AuthActor,
  ipAddress: string | null,
): Promise<void> {
  const db = getDb();
  const now = new Date();

  await db.transaction(async (tx) => {
    await tx
      .update(sessions)
      .set({ revokedAt: now })
      .where(
        and(
          eq(sessions.id, actor.sessionId),
          eq(sessions.userId, actor.id),
          isNull(sessions.revokedAt),
        ),
      );

    await recordAuditLog(tx, {
      userId: actor.id,
      module: "auth",
      action: "logout",
      entityId: actor.id,
      summary: `${actor.username} signed out`,
      metadata: {
        sessionId: actor.sessionId,
      },
      ipAddress,
    });
  });
}
