import { requireAuth } from "@/server/auth/session";
import { okResponse, toErrorResponse } from "@/server/errors/app-error";
import { getAccountSecurityOverview } from "@/server/services/security.service";

export async function GET() {
  try {
    const actor = await requireAuth();
    const security = await getAccountSecurityOverview(actor);
    return okResponse(security);
  } catch (error) {
    return toErrorResponse(error);
  }
}
