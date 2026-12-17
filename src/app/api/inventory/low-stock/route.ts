import { PERMISSIONS } from "@/lib/permissions";
import { requirePermission } from "@/server/auth/session";
import { okResponse, toErrorResponse } from "@/server/errors/app-error";
import { getLowStockSummary } from "@/server/services/inventory-alerts.service";

export async function GET() {
  try {
    await requirePermission(PERMISSIONS.PRODUCTS_VIEW);
    const summary = await getLowStockSummary();
    return okResponse(summary);
  } catch (error) {
    return toErrorResponse(error);
  }
}
