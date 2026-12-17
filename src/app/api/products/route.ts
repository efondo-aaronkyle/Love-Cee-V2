import {
  createProductSchema,
  productListQuerySchema,
} from "@/features/inventory/schemas";
import { PERMISSIONS } from "@/lib/permissions";
import { assertSameOrigin, getClientIp } from "@/server/auth/origin";
import { requirePermission } from "@/server/auth/session";
import {
  okResponse,
  parseOrThrow,
  toErrorResponse,
} from "@/server/errors/app-error";
import { createProduct, listProducts } from "@/server/services/product.service";

export async function GET(request: Request) {
  try {
    await requirePermission(PERMISSIONS.PRODUCTS_VIEW);

    const { searchParams } = new URL(request.url);
    const query = parseOrThrow(productListQuerySchema, {
      search: searchParams.get("search") ?? undefined,
      categoryId: searchParams.get("categoryId") ?? undefined,
      status: searchParams.get("status") ?? undefined,
    });

    const data = await listProducts(query);
    return okResponse(data);
  } catch (error) {
    return toErrorResponse(error);
  }
}

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    const actor = await requirePermission(PERMISSIONS.PRODUCTS_CREATE);

    const body: unknown = await request.json().catch(() => null);
    const input = parseOrThrow(createProductSchema, body);

    const product = await createProduct(input, actor, getClientIp(request));
    return okResponse({ product }, 201);
  } catch (error) {
    return toErrorResponse(error);
  }
}
