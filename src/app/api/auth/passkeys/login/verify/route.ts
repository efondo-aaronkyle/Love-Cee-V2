import type { AuthenticationResponseJSON } from "@simplewebauthn/server";
import { cookies } from "next/headers";
import { getServerEnv } from "@/lib/env";
import {
  MFA_CHALLENGE_COOKIE_NAME,
  PASSKEY_CHALLENGE_COOKIE_NAME,
  clearMfaChallengeCookie,
  clearPasskeyChallengeCookie,
  setSessionCookie,
} from "@/server/auth/cookies";
import { verifyMfaChallengeToken } from "@/server/auth/jwt";
import { assertSameOrigin, getClientIp } from "@/server/auth/origin";
import {
  checkLoginRateLimit,
  clearLoginRateLimit,
  recordFailedLoginAttempt,
} from "@/server/auth/rate-limit";
import { resolveWebAuthnRpConfig } from "@/server/auth/webauthn-config";
import {
  TooManyRequestsError,
  UnauthorizedError,
  ValidationError,
  okResponse,
  toErrorResponse,
} from "@/server/errors/app-error";
import { verifyPasskeyLogin } from "@/server/services/security.service";

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);

    const cookieStore = await cookies();
    const challengeId = cookieStore.get(PASSKEY_CHALLENGE_COOKIE_NAME)?.value;
    if (!challengeId) {
      throw new UnauthorizedError(
        "Passkey sign-in timed out. Please try again.",
      );
    }

    const mfaToken = cookieStore.get(MFA_CHALLENGE_COOKIE_NAME)?.value;
    let mfaUserId: number | null = null;
    if (mfaToken) {
      const { JWT_SECRET } = getServerEnv();
      const payload = await verifyMfaChallengeToken(mfaToken, JWT_SECRET);
      const parsedId = payload ? Number(payload.sub) : NaN;
      if (Number.isSafeInteger(parsedId) && parsedId > 0) {
        mfaUserId = parsedId;
      }
    }

    const body = (await request.json().catch(() => null)) as {
      response?: unknown;
    } | null;
    if (!body?.response || typeof body.response !== "object") {
      throw new ValidationError("Missing passkey assertion payload");
    }

    const ipAddress = getClientIp(request);
    const rateKey = `passkey:${ipAddress ?? "local"}:${mfaUserId ?? "discoverable"}`;
    const rateStatus = checkLoginRateLimit(rateKey);
    if (!rateStatus.allowed) {
      throw new TooManyRequestsError(
        `Too many failed passkey attempts. Try again in ${rateStatus.retryAfterSeconds}s.`,
      );
    }

    try {
      const result = await verifyPasskeyLogin({
        challengeId,
        mfaUserId,
        response: body.response as AuthenticationResponseJSON,
        rpConfig: resolveWebAuthnRpConfig(request),
        ipAddress,
        userAgent: request.headers.get("user-agent"),
      });

      clearLoginRateLimit(rateKey);

      const response = okResponse({
        user: {
          id: result.actor.id,
          fullName: result.actor.fullName,
          username: result.actor.username,
          email: result.actor.email,
          role: result.actor.role,
          permissions: result.actor.permissions,
        },
      });
      clearMfaChallengeCookie(response);
      clearPasskeyChallengeCookie(response);
      setSessionCookie(response, result.token);
      return response;
    } catch (verifyError) {
      recordFailedLoginAttempt(rateKey);
      throw verifyError;
    }
  } catch (error) {
    return toErrorResponse(error);
  }
}
