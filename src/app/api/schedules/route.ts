import {
  createScheduleSchema,
  scheduleListQuerySchema,
} from "@/features/schedules/schemas";
import { PERMISSIONS } from "@/lib/permissions";
import { assertSameOrigin, getClientIp } from "@/server/auth/origin";
import { requirePermission } from "@/server/auth/session";
import {
  okResponse,
  parseOrThrow,
  toErrorResponse,
} from "@/server/errors/app-error";
import {
  createSchedule,
  listSchedules,
} from "@/server/services/schedule.service";

export async function GET(request: Request) {
  try {
    await requirePermission(PERMISSIONS.SCHEDULES_VIEW);

    const { searchParams } = new URL(request.url);
    const query = parseOrThrow(scheduleListQuerySchema, {
      search: searchParams.get("search") ?? undefined,
      eventType: searchParams.get("eventType") ?? undefined,
      status: searchParams.get("status") ?? undefined,
      date: searchParams.get("date") ?? undefined,
    });

    const data = await listSchedules(query);
    return okResponse(data);
  } catch (error) {
    return toErrorResponse(error);
  }
}

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    const actor = await requirePermission(PERMISSIONS.SCHEDULES_MANAGE);

    const body: unknown = await request.json().catch(() => null);
    const input = parseOrThrow(createScheduleSchema, body);

    const schedule = await createSchedule(input, actor, getClientIp(request));
    return okResponse({ schedule }, 201);
  } catch (error) {
    return toErrorResponse(error);
  }
}
