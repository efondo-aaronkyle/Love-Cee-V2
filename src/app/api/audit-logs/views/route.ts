import { recordViewEventSchema } from "@/features/audit-logs/schemas";
import { assertSameOrigin, getClientIp } from "@/server/auth/origin";
import { requireAuth } from "@/server/auth/session";
import {
  okResponse,
  parseOrThrow,
  toErrorResponse,
} from "@/server/errors/app-error";
import { recordValidatedViewEvent } from "@/server/services/audit.service";

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    const actor = await requireAuth();

    const body: unknown = await request.json().catch(() => null);
    const input = parseOrThrow(recordViewEventSchema, body);

    const recorded = await recordValidatedViewEvent(
      actor,
      input,
      getClientIp(request),
    );
    return okResponse({ recorded });
  } catch (error) {
    return toErrorResponse(error);
  }
}
