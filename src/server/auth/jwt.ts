import { SignJWT, jwtVerify } from "jose";

export const SESSION_TTL_SECONDS = 60 * 60 * 12; // 12-hour counter shift
export const MFA_CHALLENGE_TTL_SECONDS = 60 * 5; // 5-minute 2-step login window

export interface SessionJwtPayload {
  sub: string;
  jti: string;
  role: string;
}

export interface MfaChallengeJwtPayload {
  sub: string;
  purpose: "mfa_challenge";
}

function encodeSecret(secret: string): Uint8Array {
  return new TextEncoder().encode(secret);
}

export async function signSessionToken(
  payload: SessionJwtPayload,
  secret: string,
  ttlSeconds = SESSION_TTL_SECONDS,
): Promise<string> {
  return new SignJWT({ role: payload.role })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(payload.sub)
    .setJti(payload.jti)
    .setIssuedAt()
    .setExpirationTime(`${ttlSeconds}s`)
    .sign(encodeSecret(secret));
}

export async function verifySessionToken(
  token: string,
  secret: string,
): Promise<SessionJwtPayload | null> {
  try {
    const { payload } = await jwtVerify(token, encodeSecret(secret), {
      algorithms: ["HS256"],
    });

    if (
      typeof payload.sub !== "string" ||
      typeof payload.jti !== "string" ||
      typeof payload.role !== "string" ||
      payload.purpose === "mfa_challenge"
    ) {
      return null;
    }

    return {
      sub: payload.sub,
      jti: payload.jti,
      role: payload.role,
    };
  } catch {
    return null;
  }
}

export async function signMfaChallengeToken(
  userId: number,
  secret: string,
  ttlSeconds = MFA_CHALLENGE_TTL_SECONDS,
): Promise<string> {
  return new SignJWT({ purpose: "mfa_challenge" })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(String(userId))
    .setIssuedAt()
    .setExpirationTime(`${ttlSeconds}s`)
    .sign(encodeSecret(secret));
}

export async function verifyMfaChallengeToken(
  token: string,
  secret: string,
): Promise<MfaChallengeJwtPayload | null> {
  try {
    const { payload } = await jwtVerify(token, encodeSecret(secret), {
      algorithms: ["HS256"],
    });

    if (
      typeof payload.sub !== "string" ||
      payload.purpose !== "mfa_challenge"
    ) {
      return null;
    }

    return {
      sub: payload.sub,
      purpose: "mfa_challenge",
    };
  } catch {
    return null;
  }
}
