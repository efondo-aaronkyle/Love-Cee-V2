import {
  clearMfaChallengeCookie,
  clearPasskeyChallengeCookie,
  clearSessionCookie,
} from "@/server/auth/cookies";
import { assertSameOrigin, getClientIp } from "@/server/auth/origin";
import { getCurrentActor } from "@/server/auth/session";
import { okResponse, toErrorResponse } from "@/server/errors/app-error";
import { logoutSession } from "@/server/services/auth.service";

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);

    const actor = await getCurrentActor();
    if (actor) {
      await logoutSession(actor, getClientIp(request));
    }

    const response = okResponse({ loggedOut: true });
    clearSessionCookie(response);
    clearMfaChallengeCookie(response);
    clearPasskeyChallengeCookie(response);
    return response;
  } catch (error) {
    return toErrorResponse(error);
  }
}
