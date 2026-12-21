import type { RegistrationResponseJSON } from "@simplewebauthn/server";
import { cookies } from "next/headers";
import { passkeyNameSchema } from "@/features/account/schemas";
import {
  PASSKEY_CHALLENGE_COOKIE_NAME,
  clearPasskeyChallengeCookie,
} from "@/server/auth/cookies";
import { assertSameOrigin, getClientIp } from "@/server/auth/origin";
import { requireAuth } from "@/server/auth/session";
import { resolveWebAuthnRpConfig } from "@/server/auth/webauthn-config";
import {
  ValidationError,
  okResponse,
  toErrorResponse,
} from "@/server/errors/app-error";
import { verifyPasskeyRegistration } from "@/server/services/security.service";

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    const actor = await requireAuth();

    const cookieStore = await cookies();
    const challengeId = cookieStore.get(PASSKEY_CHALLENGE_COOKIE_NAME)?.value;
    if (!challengeId) {
      throw new ValidationError(
        "Passkey setup timed out. Please try adding your passkey again.",
      );
    }

    const body = (await request.json().catch(() => null)) as {
      name?: unknown;
      response?: unknown;
    } | null;

    const parsedName = passkeyNameSchema.safeParse({ name: body?.name });
    if (!parsedName.success) {
      throw new ValidationError(
        parsedName.error.issues[0]?.message ?? "Give this passkey a name",
        { name: [parsedName.error.issues[0]?.message ?? "Invalid passkey name"] },
      );
    }

    if (!body?.response || typeof body.response !== "object") {
      throw new ValidationError("Missing passkey verification payload");
    }

    const passkey = await verifyPasskeyRegistration({
      actor,
      challengeId,
      name: parsedName.data.name,
      response: body.response as RegistrationResponseJSON,
      rpConfig: resolveWebAuthnRpConfig(request),
      ipAddress: getClientIp(request),
    });

    const response = okResponse({ passkey }, 201);
    clearPasskeyChallengeCookie(response);
    return response;
  } catch (error) {
    return toErrorResponse(error);
  }
}
