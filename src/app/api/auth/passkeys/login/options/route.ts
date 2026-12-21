import { cookies } from "next/headers";
import { getServerEnv } from "@/lib/env";
import {
  MFA_CHALLENGE_COOKIE_NAME,
  setPasskeyChallengeCookie,
} from "@/server/auth/cookies";
import { verifyMfaChallengeToken } from "@/server/auth/jwt";
import { assertSameOrigin } from "@/server/auth/origin";
import { resolveWebAuthnRpConfig } from "@/server/auth/webauthn-config";
import { okResponse, toErrorResponse } from "@/server/errors/app-error";
import { createPasskeyLoginOptions } from "@/server/services/security.service";

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);

    const cookieStore = await cookies();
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

    const { challengeId, options } = await createPasskeyLoginOptions({
      mfaUserId,
      rpConfig: resolveWebAuthnRpConfig(request),
    });

    const response = okResponse({ options });
    setPasskeyChallengeCookie(response, challengeId);
    return response;
  } catch (error) {
    return toErrorResponse(error);
  }
}
