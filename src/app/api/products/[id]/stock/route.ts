import { adjustStockSchema } from "@/features/inventory/schemas";
import { PERMISSIONS } from "@/lib/permissions";
import { assertSameOrigin, getClientIp } from "@/server/auth/origin";
import { requirePermission } from "@/server/auth/session";
import {
  okResponse,
  parseOrThrow,
  parsePositiveIntId,
  toErrorResponse,
} from "@/server/errors/app-error";
import { adjustProductStock } from "@/server/services/product.service";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function POST(request: Request, context: RouteContext) {
  try {
    assertSameOrigin(request);
    const actor = await requirePermission(PERMISSIONS.PRODUCTS_ADJUST_STOCK);
    const { id } = await context.params;
    const productId = parsePositiveIntId(id, "product ID");

    const body: unknown = await request.json().catch(() => null);
    const input = parseOrThrow(adjustStockSchema, body);

    const product = await adjustProductStock(
      productId,
      input,
      actor,
      getClientIp(request),
    );
    return okResponse({ product });
  } catch (error) {
    return toErrorResponse(error);
  }
}
