import {
  updateScheduleSchema,
  updateScheduleStatusSchema,
} from "@/features/schedules/schemas";
import { PERMISSIONS } from "@/lib/permissions";
import { assertSameOrigin, getClientIp } from "@/server/auth/origin";
import { requirePermission } from "@/server/auth/session";
import {
  ValidationError,
  okResponse,
  parseOrThrow,
  toErrorResponse,
} from "@/server/errors/app-error";
import {
  deleteSchedule,
  updateSchedule,
  updateScheduleStatus,
} from "@/server/services/schedule.service";

interface RouteContext {
  params: Promise<{ id: string }>;
}

function parseScheduleId(rawId: string): number {
  const id = Number(rawId);
  if (!Number.isSafeInteger(id) || id <= 0) {
    throw new ValidationError("Invalid schedule ID");
  }
  return id;
}

export async function PATCH(request: Request, context: RouteContext) {
  try {
    assertSameOrigin(request);
    const actor = await requirePermission(PERMISSIONS.SCHEDULES_MANAGE);
    const { id } = await context.params;
    const scheduleId = parseScheduleId(id);

    const body: unknown = await request.json().catch(() => null);
    const isStatusOnlyPatch =
      body !== null &&
      typeof body === "object" &&
      "status" in body &&
      !("title" in body);

    if (isStatusOnlyPatch) {
      const { status } = parseOrThrow(updateScheduleStatusSchema, body);
      const { schedule, createdOrderReceipt } = await updateScheduleStatus(
        scheduleId,
        status,
        actor,
        getClientIp(request),
      );
      return okResponse({ schedule, createdOrderReceipt });
    }

    const input = parseOrThrow(updateScheduleSchema, body);
    const schedule = await updateSchedule(
      scheduleId,
      input,
      actor,
      getClientIp(request),
    );
    return okResponse({ schedule });
  } catch (error) {
    return toErrorResponse(error);
  }
}

export async function DELETE(request: Request, context: RouteContext) {
  try {
    assertSameOrigin(request);
    const actor = await requirePermission(PERMISSIONS.SCHEDULES_MANAGE);
    const { id } = await context.params;
    const scheduleId = parseScheduleId(id);

    await deleteSchedule(scheduleId, actor, getClientIp(request));
    return okResponse({ deleted: true });
  } catch (error) {
    return toErrorResponse(error);
  }
}
