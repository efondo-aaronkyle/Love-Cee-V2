import { reportQuerySchema } from "@/features/orders/schemas";
import { PERMISSIONS } from "@/lib/permissions";
import { requirePermission } from "@/server/auth/session";
import {
  okResponse,
  parseOrThrow,
  toErrorResponse,
} from "@/server/errors/app-error";
import {
  getInventoryValuationReport,
  getProductPerformanceReport,
  getSalesReport,
} from "@/server/services/analytics.service";

export async function GET(request: Request) {
  try {
    await requirePermission(PERMISSIONS.REPORTS_VIEW);

    const { searchParams } = new URL(request.url);
    const query = parseOrThrow(reportQuerySchema, {
      type: searchParams.get("type") ?? undefined,
      from: searchParams.get("from") ?? undefined,
      to: searchParams.get("to") ?? undefined,
    });

    if (query.type === "inventory") {
      const report = await getInventoryValuationReport();
      return okResponse({ type: "inventory" as const, report });
    }

    if (query.type === "products") {
      const report = await getProductPerformanceReport({
        from: query.from,
        to: query.to,
      });
      return okResponse({ type: "products" as const, report });
    }

    const report = await getSalesReport({
      from: query.from,
      to: query.to,
    });
    return okResponse({ type: "sales" as const, report });
  } catch (error) {
    return toErrorResponse(error);
  }
}
