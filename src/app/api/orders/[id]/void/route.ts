import { voidOrderSchema } from "@/features/orders/schemas";
import { PERMISSIONS } from "@/lib/permissions";
import { assertSameOrigin, getClientIp } from "@/server/auth/origin";
import { requirePermission } from "@/server/auth/session";
import {
  okResponse,
  parseOrThrow,
  parsePositiveIntId,
  toErrorResponse,
} from "@/server/errors/app-error";
import { voidOrder } from "@/server/services/order.service";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function POST(request: Request, context: RouteContext) {
  try {
    assertSameOrigin(request);
    const actor = await requirePermission(PERMISSIONS.ORDERS_VOID);
    const { id } = await context.params;
    const orderId = parsePositiveIntId(id, "order ID");

    const body: unknown = await request.json().catch(() => null);
    const input = parseOrThrow(voidOrderSchema, body);

    const receipt = await voidOrder(
      orderId,
      input.reason,
      actor,
      getClientIp(request),
    );
    return okResponse({ receipt });
  } catch (error) {
    return toErrorResponse(error);
  }
}
