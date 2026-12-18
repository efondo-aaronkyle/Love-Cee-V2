import { updateProductSchema } from "@/features/inventory/schemas";
import { PERMISSIONS } from "@/lib/permissions";
import { assertSameOrigin, getClientIp } from "@/server/auth/origin";
import { requirePermission } from "@/server/auth/session";
import {
  okResponse,
  parseOrThrow,
  parsePositiveIntId,
  toErrorResponse,
} from "@/server/errors/app-error";
import { recordViewAuditLog } from "@/server/services/audit.service";
import {
  archiveProduct,
  getProductDetail,
  updateProduct,
} from "@/server/services/product.service";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function GET(request: Request, context: RouteContext) {
  try {
    const actor = await requirePermission(PERMISSIONS.PRODUCTS_VIEW);
    const { id } = await context.params;
    const productId = parsePositiveIntId(id, "product ID");

    const data = await getProductDetail(productId);
    await recordViewAuditLog({
      userId: actor.id,
      module: "products",
      action: "view",
      entityId: data.product.id,
      summary: `Viewed product ${data.product.name} (${data.product.sku})`,
      metadata: {
        sku: data.product.sku,
        categoryName: data.product.categoryName,
      },
      ipAddress: getClientIp(request),
    });

    return okResponse(data);
  } catch (error) {
    return toErrorResponse(error);
  }
}

export async function PATCH(request: Request, context: RouteContext) {
  try {
    assertSameOrigin(request);
    const actor = await requirePermission(PERMISSIONS.PRODUCTS_UPDATE);
    const { id } = await context.params;
    const productId = parsePositiveIntId(id, "product ID");

    const body: unknown = await request.json().catch(() => null);
    const input = parseOrThrow(updateProductSchema, body);

    const product = await updateProduct(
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

export async function DELETE(request: Request, context: RouteContext) {
  try {
    assertSameOrigin(request);
    const actor = await requirePermission(PERMISSIONS.PRODUCTS_DELETE);
    const { id } = await context.params;
    const productId = parsePositiveIntId(id, "product ID");

    const product = await archiveProduct(productId, actor, getClientIp(request));
    return okResponse({ product });
  } catch (error) {
    return toErrorResponse(error);
  }
}
