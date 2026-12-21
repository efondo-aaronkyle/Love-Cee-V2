import { cookies } from "next/headers";
import { verifyMfaTotpLoginSchema } from "@/features/account/schemas";
import { getServerEnv } from "@/lib/env";
import {
  MFA_CHALLENGE_COOKIE_NAME,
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
import {
  TooManyRequestsError,
  UnauthorizedError,
  ValidationError,
  okResponse,
  toErrorResponse,
} from "@/server/errors/app-error";
import { verifyMfaTotpOrRecoveryLogin } from "@/server/services/security.service";

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);

    const cookieStore = await cookies();
    const challengeToken = cookieStore.get(MFA_CHALLENGE_COOKIE_NAME)?.value;
    if (!challengeToken) {
      throw new UnauthorizedError(
        "Your verification session expired. Please sign in again.",
      );
    }

    const { JWT_SECRET } = getServerEnv();
    const challengePayload = await verifyMfaChallengeToken(
      challengeToken,
      JWT_SECRET,
    );
    const userId = challengePayload ? Number(challengePayload.sub) : NaN;
    if (!challengePayload || !Number.isSafeInteger(userId) || userId <= 0) {
      throw new UnauthorizedError(
        "Your verification session expired. Please sign in again.",
      );
    }

    const body: unknown = await request.json().catch(() => null);
    const parsed = verifyMfaTotpLoginSchema.safeParse(body);
    if (!parsed.success) {
      const fieldErrors: Record<string, string[]> = {};
      for (const issue of parsed.error.issues) {
        const key = String(issue.path[0] ?? "code");
        fieldErrors[key] = [...(fieldErrors[key] ?? []), issue.message];
      }
      throw new ValidationError("Please check your verification code", fieldErrors);
    }

    const ipAddress = getClientIp(request);
    const rateKey = `mfa:${ipAddress ?? "local"}:${userId}`;
    const rateStatus = checkLoginRateLimit(rateKey);
    if (!rateStatus.allowed) {
      throw new TooManyRequestsError(
        `Too many failed verification attempts. Try again in ${rateStatus.retryAfterSeconds}s.`,
      );
    }

    try {
      const result = await verifyMfaTotpOrRecoveryLogin({
        userId,
        code: parsed.data.code,
        isRecoveryCode: parsed.data.isRecoveryCode,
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
