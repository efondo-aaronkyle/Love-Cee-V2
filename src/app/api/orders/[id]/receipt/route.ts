import { PERMISSIONS } from "@/lib/permissions";
import { getClientIp } from "@/server/auth/origin";
import { requirePermission } from "@/server/auth/session";
import {
  okResponse,
  parsePositiveIntId,
  toErrorResponse,
} from "@/server/errors/app-error";
import { recordViewAuditLog } from "@/server/services/audit.service";
import { getOrderReceipt } from "@/server/services/order.service";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function GET(request: Request, context: RouteContext) {
  try {
    const actor = await requirePermission(PERMISSIONS.ORDERS_VIEW);
    const { id } = await context.params;
    const orderId = parsePositiveIntId(id, "order ID");

    const receipt = await getOrderReceipt(orderId);
    await recordViewAuditLog({
      userId: actor.id,
      module: "orders",
      action: "view",
      entityId: receipt.id,
      summary: `Viewed order receipt ${receipt.receiptNumber}`,
      metadata: {
        receiptNumber: receipt.receiptNumber,
        status: receipt.status,
      },
      ipAddress: getClientIp(request),
    });

    return okResponse({ receipt });
  } catch (error) {
    return toErrorResponse(error);
  }
}
