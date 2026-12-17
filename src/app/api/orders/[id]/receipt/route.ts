import { PERMISSIONS } from "@/lib/permissions";
import { requirePermission } from "@/server/auth/session";
import {
  okResponse,
  parsePositiveIntId,
  toErrorResponse,
} from "@/server/errors/app-error";
import { getOrderReceipt } from "@/server/services/order.service";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function GET(_request: Request, context: RouteContext) {
  try {
    await requirePermission(PERMISSIONS.ORDERS_VIEW);
    const { id } = await context.params;
    const orderId = parsePositiveIntId(id, "order ID");

    const receipt = await getOrderReceipt(orderId);
    return okResponse({ receipt });
  } catch (error) {
    return toErrorResponse(error);
  }
}
