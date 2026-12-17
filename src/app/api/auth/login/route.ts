import { loginSchema } from "@/features/auth/schemas";
import { setSessionCookie } from "@/server/auth/cookies";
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
      const { token, actor } = await loginWithCredentials({
        identifier: parsed.data.identifier,
        password: parsed.data.password,
        ipAddress,
        userAgent: request.headers.get("user-agent"),
      });

      clearLoginRateLimit(rateKey);

      const response = okResponse({
        user: {
          id: actor.id,
          fullName: actor.fullName,
          username: actor.username,
          email: actor.email,
          role: actor.role,
          permissions: actor.permissions,
        },
      });
      setSessionCookie(response, token);
      return response;
    } catch (authError) {
      recordFailedLoginAttempt(rateKey);
      throw authError;
    }
  } catch (error) {
    return toErrorResponse(error);
  }
}
