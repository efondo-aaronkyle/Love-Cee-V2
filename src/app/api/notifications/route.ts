import { requireAuth } from "@/server/auth/session";
import { okResponse, toErrorResponse } from "@/server/errors/app-error";
import { getNotificationsForActor } from "@/server/services/notification.service";

export async function GET() {
  try {
    const actor = await requireAuth();
    const data = await getNotificationsForActor(actor);
    return okResponse(data);
  } catch (error) {
    return toErrorResponse(error);
  }
}
