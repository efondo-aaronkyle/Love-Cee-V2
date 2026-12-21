import { createCategorySchema } from "@/features/inventory/schemas";
import { PERMISSIONS } from "@/lib/permissions";
import { assertSameOrigin, getClientIp } from "@/server/auth/origin";
import {
  requireAnyPermission,
  requirePermission,
} from "@/server/auth/session";
import {
  okResponse,
  parseOrThrow,
  toErrorResponse,
} from "@/server/errors/app-error";
import {
  createCategory,
  listCategories,
} from "@/server/services/category.service";

export async function GET(request: Request) {
  try {
    await requireAnyPermission([
      PERMISSIONS.PRODUCTS_VIEW,
      PERMISSIONS.ORDERS_CREATE,
    ]);

    const { searchParams } = new URL(request.url);
    const includeInactive = searchParams.get("includeInactive") === "true";

    const categories = await listCategories({ includeInactive });
    return okResponse({ items: categories });
  } catch (error) {
    return toErrorResponse(error);
  }
}

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    const actor = await requirePermission(PERMISSIONS.PRODUCTS_CREATE);

    const body: unknown = await request.json().catch(() => null);
    const input = parseOrThrow(createCategorySchema, body);

    const category = await createCategory(input, actor, getClientIp(request));
    return okResponse({ category }, 201);
  } catch (error) {
    return toErrorResponse(error);
  }
}
