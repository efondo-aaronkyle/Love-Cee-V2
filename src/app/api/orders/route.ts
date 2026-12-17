import { orderListQuerySchema } from "@/features/orders/schemas";
import { createOrderSchema } from "@/features/pos/schemas";
import { PERMISSIONS } from "@/lib/permissions";
import { assertSameOrigin, getClientIp } from "@/server/auth/origin";
import { requirePermission } from "@/server/auth/session";
import {
  okResponse,
  parseOrThrow,
  toErrorResponse,
} from "@/server/errors/app-error";
import { createOrder, listOrders } from "@/server/services/order.service";

export async function GET(request: Request) {
  try {
    await requirePermission(PERMISSIONS.ORDERS_VIEW);

    const { searchParams } = new URL(request.url);
    const query = parseOrThrow(orderListQuerySchema, {
      search: searchParams.get("search") ?? undefined,
      status: searchParams.get("status") ?? undefined,
      paymentMethod: searchParams.get("paymentMethod") ?? undefined,
      from: searchParams.get("from") ?? undefined,
      to: searchParams.get("to") ?? undefined,
      page: searchParams.get("page") ?? undefined,
      pageSize: searchParams.get("pageSize") ?? undefined,
    });

    const data = await listOrders(query);
    return okResponse(data);
  } catch (error) {
    return toErrorResponse(error);
  }
}

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    const actor = await requirePermission(PERMISSIONS.ORDERS_CREATE);

    const body: unknown = await request.json().catch(() => null);
    const input = parseOrThrow(createOrderSchema, body);

    const result = await createOrder(input, actor, getClientIp(request));
    return okResponse(result, result.idempotentReplay ? 200 : 201);
  } catch (error) {
    return toErrorResponse(error);
  }
}
