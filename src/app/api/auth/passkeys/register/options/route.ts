import { setPasskeyChallengeCookie } from "@/server/auth/cookies";
import { assertSameOrigin } from "@/server/auth/origin";
import { requireAuth } from "@/server/auth/session";
import { resolveWebAuthnRpConfig } from "@/server/auth/webauthn-config";
import { okResponse, toErrorResponse } from "@/server/errors/app-error";
import { createPasskeyRegistrationOptions } from "@/server/services/security.service";

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    const actor = await requireAuth();
    const rpConfig = resolveWebAuthnRpConfig(request);

    const { challengeId, options } = await createPasskeyRegistrationOptions(
      actor,
      rpConfig,
    );

    const response = okResponse({ options });
    setPasskeyChallengeCookie(response, challengeId);
    return response;
  } catch (error) {
    return toErrorResponse(error);
  }
}
