import { dateRangeQuerySchema } from "@/lib/date-range";
import { PERMISSIONS } from "@/lib/permissions";
import { requirePermission } from "@/server/auth/session";
import {
  okResponse,
  parseOrThrow,
  toErrorResponse,
} from "@/server/errors/app-error";
import { getDashboardSummary } from "@/server/services/analytics.service";

export async function GET(request: Request) {
  try {
    await requirePermission(PERMISSIONS.DASHBOARD_VIEW);

    const { searchParams } = new URL(request.url);
    const range = parseOrThrow(dateRangeQuerySchema, {
      from: searchParams.get("from") ?? undefined,
      to: searchParams.get("to") ?? undefined,
    });

    const summary = await getDashboardSummary(range);
    return okResponse(summary);
  } catch (error) {
    return toErrorResponse(error);
  }
}
