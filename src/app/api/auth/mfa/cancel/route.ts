import {
  clearMfaChallengeCookie,
  clearPasskeyChallengeCookie,
} from "@/server/auth/cookies";
import { assertSameOrigin } from "@/server/auth/origin";
import { okResponse, toErrorResponse } from "@/server/errors/app-error";

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    const response = okResponse({ cleared: true });
    clearMfaChallengeCookie(response);
    clearPasskeyChallengeCookie(response);
    return response;
  } catch (error) {
    return toErrorResponse(error);
  }
}
