import "server-only";
import crypto from "node:crypto";
import {
  generateAuthenticationOptions,
  generateRegistrationOptions,
  verifyAuthenticationResponse,
  verifyRegistrationResponse,
  type AuthenticationResponseJSON,
  type AuthenticatorTransport,
  type PublicKeyCredentialCreationOptionsJSON,
  type PublicKeyCredentialRequestOptionsJSON,
  type RegistrationResponseJSON,
} from "@simplewebauthn/server";
import bcrypt from "bcryptjs";
import { and, count, desc, eq, gt, isNull, lt, ne } from "drizzle-orm";
import QRCode from "qrcode";
import type { ChangePasswordInput } from "@/features/account/schemas";
import type {
  AccountSecurityOverview,
  PasskeyItem,
  TotpSetupPayload,
} from "@/features/account/types";
import { getServerEnv } from "@/lib/env";
import { decryptSecret, encryptSecret } from "@/server/auth/crypto";
import { MFA_CHALLENGE_TTL_SECONDS } from "@/server/auth/jwt";
import type { AuthActor } from "@/server/auth/session";
import {
  buildTotpUri,
  formatTotpSecretForManualEntry,
  generateRecoveryCodes,
  generateTotpSecret,
  normalizeRecoveryCode,
  verifyTotpCode,
} from "@/server/auth/totp";
import type { WebAuthnRpConfig } from "@/server/auth/webauthn-config";
import { getDb } from "@/server/db";
import {
  authChallenges,
  sessions,
  userMfaRecoveryCodes,
  userPasskeys,
  users,
} from "@/server/db/schema";
import {
  ConflictError,
  NotFoundError,
  UnauthorizedError,
  ValidationError,
} from "@/server/errors/app-error";
import { recordAuditLog } from "@/server/services/audit.service";
import {
  issueSessionForUser,
  type LoginSessionResult,
} from "@/server/services/auth.service";

const PASSWORD_BCRYPT_ROUNDS = 12;
const RECOVERY_CODE_BCRYPT_ROUNDS = 10;

async function verifyCurrentUserPassword(
  userId: number,
  currentPassword: string,
): Promise<string> {
  const db = getDb();
  const [userRow] = await db
    .select({
      id: users.id,
      passwordHash: users.passwordHash,
      isActive: users.isActive,
      deletedAt: users.deletedAt,
    })
    .from(users)
    .where(eq(users.id, userId))
    .limit(1);

  if (!userRow || !userRow.isActive || userRow.deletedAt !== null) {
    throw new UnauthorizedError("Account is no longer active");
  }

  const valid = await bcrypt.compare(currentPassword, userRow.passwordHash);
  if (!valid) {
    throw new ValidationError("Current password is incorrect", {
      currentPassword: ["Current password is incorrect"],
    });
  }

  return userRow.passwordHash;
}

function serializePasskeyRow(row: {
  id: string;
  name: string;
  deviceType: string;
  backedUp: boolean;
  lastUsedAt: Date | null;
  createdAt: Date;
}): PasskeyItem {
  return {
    id: row.id,
    name: row.name,
    deviceType: row.deviceType,
    backedUp: row.backedUp,
    lastUsedAt: row.lastUsedAt ? row.lastUsedAt.toISOString() : null,
    createdAt: row.createdAt.toISOString(),
  };
}

export async function getAccountSecurityOverview(
  actor: AuthActor,
): Promise<AccountSecurityOverview> {
  const db = getDb();
  const now = new Date();

  const [[userRow], [recoveryCountRow], passkeyRows, [sessionCountRow]] =
    await Promise.all([
      db
        .select({
          totpEnabled: users.totpEnabled,
          totpEnabledAt: users.totpEnabledAt,
        })
        .from(users)
        .where(eq(users.id, actor.id))
        .limit(1),
      db
        .select({ total: count() })
        .from(userMfaRecoveryCodes)
        .where(
          and(
            eq(userMfaRecoveryCodes.userId, actor.id),
            isNull(userMfaRecoveryCodes.usedAt),
          ),
        ),
      db
        .select({
          id: userPasskeys.id,
          name: userPasskeys.name,
          deviceType: userPasskeys.deviceType,
          backedUp: userPasskeys.backedUp,
          lastUsedAt: userPasskeys.lastUsedAt,
          createdAt: userPasskeys.createdAt,
        })
        .from(userPasskeys)
        .where(eq(userPasskeys.userId, actor.id))
        .orderBy(desc(userPasskeys.createdAt)),
      db
        .select({ total: count() })
        .from(sessions)
        .where(
          and(
            eq(sessions.userId, actor.id),
            isNull(sessions.revokedAt),
            gt(sessions.expiresAt, now),
          ),
        ),
    ]);

  if (!userRow) {
    throw new NotFoundError("Account not found");
  }

  return {
    totpEnabled: userRow.totpEnabled,
    totpEnabledAt: userRow.totpEnabledAt
      ? userRow.totpEnabledAt.toISOString()
      : null,
    remainingRecoveryCodes: Number(recoveryCountRow?.total ?? 0),
    passkeys: passkeyRows.map(serializePasskeyRow),
    activeSessionCount: Number(sessionCountRow?.total ?? 0),
  };
}

export async function changeOwnPassword(
  actor: AuthActor,
  input: ChangePasswordInput,
  ipAddress: string | null,
): Promise<{ revokedOtherSessions: boolean }> {
  await verifyCurrentUserPassword(actor.id, input.currentPassword);

  const newHash = await bcrypt.hash(input.newPassword, PASSWORD_BCRYPT_ROUNDS);
  const db = getDb();
  const now = new Date();

  await db.transaction(async (tx) => {
    await tx
      .update(users)
      .set({ passwordHash: newHash })
      .where(eq(users.id, actor.id));

    if (input.revokeOtherSessions) {
      await tx
        .update(sessions)
        .set({ revokedAt: now })
        .where(
          and(
            eq(sessions.userId, actor.id),
            ne(sessions.id, actor.sessionId),
            isNull(sessions.revokedAt),
          ),
        );
    }

    await recordAuditLog(tx, {
      userId: actor.id,
      module: "auth",
      action: "password_changed",
      entityId: actor.id,
      summary: `${actor.username} changed their password`,
      metadata: {
        revokedOtherSessions: input.revokeOtherSessions,
      },
      ipAddress,
    });
  });

  return { revokedOtherSessions: input.revokeOtherSessions };
}

export async function beginTotpSetup(
  actor: AuthActor,
): Promise<TotpSetupPayload> {
  const db = getDb();
  const [userRow] = await db
    .select({
      totpEnabled: users.totpEnabled,
      email: users.email,
      username: users.username,
    })
    .from(users)
    .where(eq(users.id, actor.id))
    .limit(1);

  if (!userRow) {
    throw new NotFoundError("Account not found");
  }
  if (userRow.totpEnabled) {
    throw new ConflictError(
      "Authenticator app is already enabled on this account.",
    );
  }

  const { JWT_SECRET, SHOP_NAME } = getServerEnv();
  const secret = generateTotpSecret();
  const encrypted = encryptSecret(secret, JWT_SECRET);

  await db
    .update(users)
    .set({
      totpSecretEncrypted: encrypted,
      totpEnabled: false,
      totpLastUsedStep: null,
    })
    .where(eq(users.id, actor.id));

  const accountName = userRow.email || userRow.username;
  const otpauthUri = buildTotpUri({
    issuer: SHOP_NAME,
    accountName,
    secret,
  });

  const qrCodeDataUrl = await QRCode.toDataURL(otpauthUri, {
    width: 224,
    margin: 2,
    errorCorrectionLevel: "M",
    color: {
      dark: "#261815",
      light: "#FFFFFF",
    },
  });

  return {
    qrCodeDataUrl,
    manualSecret: formatTotpSecretForManualEntry(secret),
    issuer: SHOP_NAME,
    accountName,
  };
}

export async function confirmAndEnableTotp(
  actor: AuthActor,
  code: string,
  ipAddress: string | null,
): Promise<{ recoveryCodes: string[] }> {
  const db = getDb();
  const [userRow] = await db
    .select({
      totpEnabled: users.totpEnabled,
      totpSecretEncrypted: users.totpSecretEncrypted,
    })
    .from(users)
    .where(eq(users.id, actor.id))
    .limit(1);

  if (!userRow) {
    throw new NotFoundError("Account not found");
  }
  if (userRow.totpEnabled) {
    throw new ConflictError("Authenticator app is already enabled.");
  }
  if (!userRow.totpSecretEncrypted) {
    throw new ValidationError(
      "Start authenticator setup first to generate a QR code.",
    );
  }

  const { JWT_SECRET } = getServerEnv();
  const secret = decryptSecret(userRow.totpSecretEncrypted, JWT_SECRET);
  const verification = verifyTotpCode({ secret, code });

  if (!verification.valid || verification.matchedStep === null) {
    throw new ValidationError(
      "That 6-digit code is incorrect or expired. Try the newest code in your authenticator app.",
      { code: ["Invalid or expired 6-digit code"] },
    );
  }

  const recoveryCodes = generateRecoveryCodes(8);
  const hashedCodes = await Promise.all(
    recoveryCodes.map((rawCode) =>
      bcrypt.hash(rawCode, RECOVERY_CODE_BCRYPT_ROUNDS),
    ),
  );
  const now = new Date();

  await db.transaction(async (tx) => {
    await tx
      .update(users)
      .set({
        totpEnabled: true,
        totpEnabledAt: now,
        totpLastUsedStep: verification.matchedStep,
      })
      .where(eq(users.id, actor.id));

    await tx
      .delete(userMfaRecoveryCodes)
      .where(eq(userMfaRecoveryCodes.userId, actor.id));

    await tx.insert(userMfaRecoveryCodes).values(
      hashedCodes.map((codeHash) => ({
        userId: actor.id,
        codeHash,
      })),
    );

    await recordAuditLog(tx, {
      userId: actor.id,
      module: "auth",
      action: "mfa_totp_enabled",
      entityId: actor.id,
      summary: `${actor.username} enabled Authenticator App (2-step verification)`,
      ipAddress,
    });
  });

  return { recoveryCodes };
}

export async function disableTotp(
  actor: AuthActor,
  currentPassword: string,
  ipAddress: string | null,
): Promise<void> {
  await verifyCurrentUserPassword(actor.id, currentPassword);

  const db = getDb();
  const [userRow] = await db
    .select({ totpEnabled: users.totpEnabled })
    .from(users)
    .where(eq(users.id, actor.id))
    .limit(1);

  if (!userRow?.totpEnabled) {
    throw new ValidationError("Authenticator app is not currently enabled.");
  }

  await db.transaction(async (tx) => {
    await tx
      .update(users)
      .set({
        totpEnabled: false,
        totpSecretEncrypted: null,
        totpEnabledAt: null,
        totpLastUsedStep: null,
      })
      .where(eq(users.id, actor.id));

    await tx
      .delete(userMfaRecoveryCodes)
      .where(eq(userMfaRecoveryCodes.userId, actor.id));

    await recordAuditLog(tx, {
      userId: actor.id,
      module: "auth",
      action: "mfa_totp_disabled",
      entityId: actor.id,
      summary: `${actor.username} turned off Authenticator App verification`,
      ipAddress,
    });
  });
}

export async function regenerateRecoveryCodes(
  actor: AuthActor,
  currentPassword: string,
  ipAddress: string | null,
): Promise<{ recoveryCodes: string[] }> {
  await verifyCurrentUserPassword(actor.id, currentPassword);

  const db = getDb();
  const [userRow] = await db
    .select({ totpEnabled: users.totpEnabled })
    .from(users)
    .where(eq(users.id, actor.id))
    .limit(1);

  if (!userRow?.totpEnabled) {
    throw new ValidationError(
      "Enable an authenticator app first before generating backup codes.",
    );
  }

  const recoveryCodes = generateRecoveryCodes(8);
  const hashedCodes = await Promise.all(
    recoveryCodes.map((rawCode) =>
      bcrypt.hash(rawCode, RECOVERY_CODE_BCRYPT_ROUNDS),
    ),
  );

  await db.transaction(async (tx) => {
    await tx
      .delete(userMfaRecoveryCodes)
      .where(eq(userMfaRecoveryCodes.userId, actor.id));

    await tx.insert(userMfaRecoveryCodes).values(
      hashedCodes.map((codeHash) => ({
        userId: actor.id,
        codeHash,
      })),
    );

    await recordAuditLog(tx, {
      userId: actor.id,
      module: "auth",
      action: "mfa_recovery_regenerated",
      entityId: actor.id,
      summary: `${actor.username} generated new MFA backup codes`,
      ipAddress,
    });
  });

  return { recoveryCodes };
}

export async function verifyMfaTotpOrRecoveryLogin(params: {
  userId: number;
  code: string;
  isRecoveryCode: boolean;
  ipAddress: string | null;
  userAgent: string | null;
}): Promise<LoginSessionResult> {
  const db = getDb();
  const [userRow] = await db
    .select({
      id: users.id,
      isActive: users.isActive,
      deletedAt: users.deletedAt,
      totpEnabled: users.totpEnabled,
      totpSecretEncrypted: users.totpSecretEncrypted,
      totpLastUsedStep: users.totpLastUsedStep,
    })
    .from(users)
    .where(eq(users.id, params.userId))
    .limit(1);

  if (!userRow || !userRow.isActive || userRow.deletedAt !== null) {
    throw new UnauthorizedError("Account is unavailable");
  }
  if (!userRow.totpEnabled || !userRow.totpSecretEncrypted) {
    throw new UnauthorizedError(
      "Authenticator app verification is not enabled for this account.",
    );
  }

  if (params.isRecoveryCode) {
    const normalized = normalizeRecoveryCode(params.code);
    const unusedRows = await db
      .select({
        id: userMfaRecoveryCodes.id,
        codeHash: userMfaRecoveryCodes.codeHash,
      })
      .from(userMfaRecoveryCodes)
      .where(
        and(
          eq(userMfaRecoveryCodes.userId, userRow.id),
          isNull(userMfaRecoveryCodes.usedAt),
        ),
      );

    let matchedRowId: number | null = null;
    for (const row of unusedRows) {
      const ok = await bcrypt.compare(normalized, row.codeHash);
      if (ok) {
        matchedRowId = row.id;
        break;
      }
    }

    if (matchedRowId === null) {
      throw new UnauthorizedError("Invalid or already used backup code");
    }

    const now = new Date();
    const [updateResult] = await db
      .update(userMfaRecoveryCodes)
      .set({ usedAt: now })
      .where(
        and(
          eq(userMfaRecoveryCodes.id, matchedRowId),
          isNull(userMfaRecoveryCodes.usedAt),
        ),
      );

    if (updateResult.affectedRows === 0) {
      throw new UnauthorizedError("Backup code was already used");
    }

    return issueSessionForUser({
      userId: userRow.id,
      ipAddress: params.ipAddress,
      userAgent: params.userAgent,
      loginMethod: "recovery_code",
    });
  }

  const { JWT_SECRET } = getServerEnv();
  const secret = decryptSecret(userRow.totpSecretEncrypted, JWT_SECRET);
  const verification = verifyTotpCode({
    secret,
    code: params.code,
    lastUsedStep: userRow.totpLastUsedStep,
  });

  if (!verification.valid || verification.matchedStep === null) {
    throw new UnauthorizedError(
      "Invalid or expired 6-digit code. Wait for the next code and try again.",
    );
  }

  await db
    .update(users)
    .set({ totpLastUsedStep: verification.matchedStep })
    .where(eq(users.id, userRow.id));

  return issueSessionForUser({
    userId: userRow.id,
    ipAddress: params.ipAddress,
    userAgent: params.userAgent,
    loginMethod: "totp",
  });
}

// ============================================================================
// Passkeys (WebAuthn)
// ============================================================================

async function cleanupExpiredChallenges(): Promise<void> {
  const db = getDb();
  await db
    .delete(authChallenges)
    .where(lt(authChallenges.expiresAt, new Date()));
}

export async function createPasskeyRegistrationOptions(
  actor: AuthActor,
  rpConfig: WebAuthnRpConfig,
): Promise<{
  challengeId: string;
  options: PublicKeyCredentialCreationOptionsJSON;
}> {
  const db = getDb();
  await cleanupExpiredChallenges().catch(() => undefined);

  const existingPasskeys = await db
    .select({
      id: userPasskeys.id,
      transports: userPasskeys.transports,
    })
    .from(userPasskeys)
    .where(eq(userPasskeys.userId, actor.id));

  const options = await generateRegistrationOptions({
    rpName: rpConfig.rpName,
    rpID: rpConfig.rpID,
    userName: actor.username,
    userDisplayName: actor.fullName,
    userID: new Uint8Array(Buffer.from(String(actor.id), "utf8")),
    attestationType: "none",
    excludeCredentials: existingPasskeys.map((row) => ({
      id: row.id,
      transports: (row.transports ?? undefined) as
        | AuthenticatorTransport[]
        | undefined,
    })),
    authenticatorSelection: {
      residentKey: "preferred",
      userVerification: "preferred",
    },
  });

  const challengeId = crypto.randomUUID();
  const expiresAt = new Date(Date.now() + MFA_CHALLENGE_TTL_SECONDS * 1000);

  await db.insert(authChallenges).values({
    id: challengeId,
    userId: actor.id,
    purpose: "passkey_register",
    challenge: options.challenge,
    expiresAt,
  });

  return { challengeId, options };
}

export async function verifyPasskeyRegistration(params: {
  actor: AuthActor;
  challengeId: string;
  name: string;
  response: RegistrationResponseJSON;
  rpConfig: WebAuthnRpConfig;
  ipAddress: string | null;
}): Promise<PasskeyItem> {
  const db = getDb();
  const now = new Date();

  const [challengeRow] = await db
    .select()
    .from(authChallenges)
    .where(
      and(
        eq(authChallenges.id, params.challengeId),
        eq(authChallenges.userId, params.actor.id),
        eq(authChallenges.purpose, "passkey_register"),
        isNull(authChallenges.consumedAt),
        gt(authChallenges.expiresAt, now),
      ),
    )
    .limit(1);

  if (!challengeRow) {
    throw new ValidationError(
      "Passkey setup timed out. Please try adding your passkey again.",
    );
  }

  let verification;
  try {
    verification = await verifyRegistrationResponse({
      response: params.response,
      expectedChallenge: challengeRow.challenge,
      expectedOrigin: params.rpConfig.expectedOrigin,
      expectedRPID: params.rpConfig.rpID,
      requireUserVerification: false,
    });
  } catch (error) {
    const message =
      error instanceof Error
        ? error.message
        : "Could not verify passkey registration";
    throw new ValidationError(message);
  }

  if (!verification.verified || !verification.registrationInfo) {
    throw new ValidationError("Passkey verification failed. Please try again.");
  }

  const { credential, credentialDeviceType, credentialBackedUp } =
    verification.registrationInfo;

  const [existing] = await db
    .select({ id: userPasskeys.id })
    .from(userPasskeys)
    .where(eq(userPasskeys.id, credential.id))
    .limit(1);

  if (existing) {
    throw new ConflictError("This passkey is already registered.");
  }

  const publicKeyB64 = Buffer.from(credential.publicKey).toString("base64url");
  const trimmedName = params.name.trim();
  const transports = credential.transports ?? [];

  await db.transaction(async (tx) => {
    await tx
      .update(authChallenges)
      .set({ consumedAt: now })
      .where(eq(authChallenges.id, challengeRow.id));

    await tx.insert(userPasskeys).values({
      id: credential.id,
      userId: params.actor.id,
      name: trimmedName,
      publicKey: publicKeyB64,
      counter: credential.counter,
      deviceType: credentialDeviceType,
      backedUp: credentialBackedUp,
      transports,
    });

    await recordAuditLog(tx, {
      userId: params.actor.id,
      module: "auth",
      action: "passkey_added",
      entityId: credential.id.slice(0, 64),
      summary: `${params.actor.username} added passkey "${trimmedName}"`,
      metadata: {
        deviceType: credentialDeviceType,
        backedUp: credentialBackedUp,
      },
      ipAddress: params.ipAddress,
    });
  });

  return {
    id: credential.id,
    name: trimmedName,
    deviceType: credentialDeviceType,
    backedUp: credentialBackedUp,
    lastUsedAt: null,
    createdAt: now.toISOString(),
  };
}

export async function renamePasskey(
  actor: AuthActor,
  passkeyId: string,
  name: string,
  ipAddress: string | null,
): Promise<PasskeyItem> {
  const db = getDb();
  const [existing] = await db
    .select()
    .from(userPasskeys)
    .where(
      and(eq(userPasskeys.id, passkeyId), eq(userPasskeys.userId, actor.id)),
    )
    .limit(1);

  if (!existing) {
    throw new NotFoundError("Passkey not found");
  }

  const trimmed = name.trim();
  await db.transaction(async (tx) => {
    await tx
      .update(userPasskeys)
      .set({ name: trimmed })
      .where(eq(userPasskeys.id, existing.id));

    await recordAuditLog(tx, {
      userId: actor.id,
      module: "auth",
      action: "passkey_renamed",
      entityId: existing.id.slice(0, 64),
      summary: `${actor.username} renamed passkey "${existing.name}" to "${trimmed}"`,
      ipAddress,
    });
  });

  return serializePasskeyRow({ ...existing, name: trimmed });
}

export async function deletePasskey(
  actor: AuthActor,
  passkeyId: string,
  ipAddress: string | null,
): Promise<void> {
  const db = getDb();
  const [existing] = await db
    .select()
    .from(userPasskeys)
    .where(
      and(eq(userPasskeys.id, passkeyId), eq(userPasskeys.userId, actor.id)),
    )
    .limit(1);

  if (!existing) {
    throw new NotFoundError("Passkey not found");
  }

  await db.transaction(async (tx) => {
    await tx.delete(userPasskeys).where(eq(userPasskeys.id, existing.id));

    await recordAuditLog(tx, {
      userId: actor.id,
      module: "auth",
      action: "passkey_removed",
      entityId: existing.id.slice(0, 64),
      summary: `${actor.username} removed passkey "${existing.name}"`,
      ipAddress,
    });
  });
}

export async function createPasskeyLoginOptions(params: {
  mfaUserId: number | null;
  rpConfig: WebAuthnRpConfig;
}): Promise<{
  challengeId: string;
  options: PublicKeyCredentialRequestOptionsJSON;
}> {
  const db = getDb();
  await cleanupExpiredChallenges().catch(() => undefined);

  let allowCredentials:
    | { id: string; transports?: AuthenticatorTransport[] }[]
    | undefined;

  if (params.mfaUserId !== null) {
    const userPasskeyRows = await db
      .select({
        id: userPasskeys.id,
        transports: userPasskeys.transports,
      })
      .from(userPasskeys)
      .where(eq(userPasskeys.userId, params.mfaUserId));

    if (userPasskeyRows.length === 0) {
      throw new ValidationError("No passkeys are registered on this account.");
    }

    allowCredentials = userPasskeyRows.map((row) => ({
      id: row.id,
      transports: (row.transports ?? undefined) as
        | AuthenticatorTransport[]
        | undefined,
    }));
  }

  const options = await generateAuthenticationOptions({
    rpID: params.rpConfig.rpID,
    userVerification: "preferred",
    ...(allowCredentials ? { allowCredentials } : {}),
  });

  const challengeId = crypto.randomUUID();
  const expiresAt = new Date(Date.now() + MFA_CHALLENGE_TTL_SECONDS * 1000);

  await db.insert(authChallenges).values({
    id: challengeId,
    userId: params.mfaUserId,
    purpose: "passkey_login",
    challenge: options.challenge,
    expiresAt,
  });

  return { challengeId, options };
}

export async function verifyPasskeyLogin(params: {
  challengeId: string;
  mfaUserId: number | null;
  response: AuthenticationResponseJSON;
  rpConfig: WebAuthnRpConfig;
  ipAddress: string | null;
  userAgent: string | null;
}): Promise<LoginSessionResult> {
  const db = getDb();
  const now = new Date();

  const [challengeRow] = await db
    .select()
    .from(authChallenges)
    .where(
      and(
        eq(authChallenges.id, params.challengeId),
        eq(authChallenges.purpose, "passkey_login"),
        isNull(authChallenges.consumedAt),
        gt(authChallenges.expiresAt, now),
      ),
    )
    .limit(1);

  if (!challengeRow) {
    throw new UnauthorizedError(
      "Passkey sign-in expired. Please try again.",
    );
  }

  if (
    challengeRow.userId !== null &&
    params.mfaUserId !== null &&
    challengeRow.userId !== params.mfaUserId
  ) {
    throw new UnauthorizedError("Passkey challenge does not match this account.");
  }

  const [passkeyRow] = await db
    .select()
    .from(userPasskeys)
    .where(eq(userPasskeys.id, params.response.id))
    .limit(1);

  if (!passkeyRow) {
    throw new UnauthorizedError(
      "No Love Cee account matches this passkey. Sign in with your password instead.",
    );
  }

  const expectedUserId = challengeRow.userId ?? params.mfaUserId;
  if (expectedUserId !== null && passkeyRow.userId !== expectedUserId) {
    throw new UnauthorizedError("This passkey belongs to a different account.");
  }

  let verification;
  try {
    verification = await verifyAuthenticationResponse({
      response: params.response,
      expectedChallenge: challengeRow.challenge,
      expectedOrigin: params.rpConfig.expectedOrigin,
      expectedRPID: params.rpConfig.rpID,
      requireUserVerification: false,
      credential: {
        id: passkeyRow.id,
        publicKey: new Uint8Array(Buffer.from(passkeyRow.publicKey, "base64url")),
        counter: passkeyRow.counter,
        transports: (passkeyRow.transports ?? undefined) as
          | AuthenticatorTransport[]
          | undefined,
      },
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Passkey verification failed";
    throw new UnauthorizedError(message);
  }

  if (!verification.verified) {
    throw new UnauthorizedError("Passkey verification failed.");
  }

  await db.transaction(async (tx) => {
    await tx
      .update(authChallenges)
      .set({ consumedAt: now })
      .where(eq(authChallenges.id, challengeRow.id));

    await tx
      .update(userPasskeys)
      .set({
        counter: verification.authenticationInfo.newCounter,
        backedUp: verification.authenticationInfo.credentialBackedUp,
        lastUsedAt: now,
      })
      .where(eq(userPasskeys.id, passkeyRow.id));
  });

  return issueSessionForUser({
    userId: passkeyRow.userId,
    ipAddress: params.ipAddress,
    userAgent: params.userAgent,
    loginMethod: "passkey",
  });
}
