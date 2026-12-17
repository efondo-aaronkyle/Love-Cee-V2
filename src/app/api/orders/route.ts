import { createOrderSchema } from "@/features/pos/schemas";
import { PERMISSIONS } from "@/lib/permissions";
import { assertSameOrigin, getClientIp } from "@/server/auth/origin";
import { requirePermission } from "@/server/auth/session";
import {
  okResponse,
  parseOrThrow,
  toErrorResponse,
} from "@/server/errors/app-error";
import { createOrder } from "@/server/services/order.service";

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
