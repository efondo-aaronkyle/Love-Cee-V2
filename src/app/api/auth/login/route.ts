import { loginSchema } from "@/features/auth/schemas";
import {
  clearMfaChallengeCookie,
  setMfaChallengeCookie,
  setSessionCookie,
} from "@/server/auth/cookies";
import { assertSameOrigin, getClientIp } from "@/server/auth/origin";
import {
  checkLoginRateLimit,
  clearLoginRateLimit,
  recordFailedLoginAttempt,
} from "@/server/auth/rate-limit";
import {
  TooManyRequestsError,
  ValidationError,
  okResponse,
  toErrorResponse,
} from "@/server/errors/app-error";
import { loginWithCredentials } from "@/server/services/auth.service";

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);

    const body: unknown = await request.json().catch(() => null);
    const parsed = loginSchema.safeParse(body);

    if (!parsed.success) {
      const fieldErrors: Record<string, string[]> = {};
      for (const issue of parsed.error.issues) {
        const key = String(issue.path[0] ?? "form");
        fieldErrors[key] = [...(fieldErrors[key] ?? []), issue.message];
      }
      throw new ValidationError("Please check your login details", fieldErrors);
    }

    const ipAddress = getClientIp(request);
    const rateKey = `${ipAddress ?? "local"}:${parsed.data.identifier.toLowerCase()}`;
    const rateStatus = checkLoginRateLimit(rateKey);

    if (!rateStatus.allowed) {
      throw new TooManyRequestsError(
        `Too many failed login attempts. Try again in ${rateStatus.retryAfterSeconds}s.`,
      );
    }

    try {
      const result = await loginWithCredentials({
        identifier: parsed.data.identifier,
        password: parsed.data.password,
        ipAddress,
        userAgent: request.headers.get("user-agent"),
      });

      clearLoginRateLimit(rateKey);

      if (result.mfaRequired) {
        const response = okResponse({
          mfaRequired: true as const,
          methods: result.methods,
          userHint: result.userHint,
        });
        setMfaChallengeCookie(response, result.challengeToken);
        return response;
      }

      const response = okResponse({
        mfaRequired: false as const,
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
      setSessionCookie(response, result.token);
      return response;
    } catch (authError) {
      recordFailedLoginAttempt(rateKey);
      throw authError;
    }
  } catch (error) {
    return toErrorResponse(error);
  }
}
