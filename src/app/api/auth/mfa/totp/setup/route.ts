import { assertSameOrigin } from "@/server/auth/origin";
import { requireAuth } from "@/server/auth/session";
import { okResponse, toErrorResponse } from "@/server/errors/app-error";
import { beginTotpSetup } from "@/server/services/security.service";

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    const actor = await requireAuth();
    const setup = await beginTotpSetup(actor);
    return okResponse(setup);
  } catch (error) {
    return toErrorResponse(error);
  }
}
