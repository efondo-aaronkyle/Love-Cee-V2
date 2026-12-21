import { updateCategorySchema } from "@/features/inventory/schemas";
import { PERMISSIONS } from "@/lib/permissions";
import { assertSameOrigin, getClientIp } from "@/server/auth/origin";
import { requirePermission } from "@/server/auth/session";
import {
  ValidationError,
  okResponse,
  parseOrThrow,
  toErrorResponse,
} from "@/server/errors/app-error";
import {
  deleteCategory,
  updateCategory,
} from "@/server/services/category.service";

interface RouteContext {
  params: Promise<{ id: string }>;
}

function parseCategoryId(rawId: string): number {
  const id = Number(rawId);
  if (!Number.isSafeInteger(id) || id <= 0) {
    throw new ValidationError("Invalid category ID");
  }
  return id;
}

export async function PATCH(request: Request, context: RouteContext) {
  try {
    assertSameOrigin(request);
    const actor = await requirePermission(PERMISSIONS.PRODUCTS_UPDATE);
    const { id } = await context.params;
    const categoryId = parseCategoryId(id);

    const body: unknown = await request.json().catch(() => null);
    const input = parseOrThrow(updateCategorySchema, body);

    const category = await updateCategory(
      categoryId,
      input,
      actor,
      getClientIp(request),
    );
    return okResponse({ category });
  } catch (error) {
    return toErrorResponse(error);
  }
}

export async function DELETE(request: Request, context: RouteContext) {
  try {
    assertSameOrigin(request);
    const actor = await requirePermission(PERMISSIONS.PRODUCTS_DELETE);
    const { id } = await context.params;
    const categoryId = parseCategoryId(id);

    await deleteCategory(categoryId, actor, getClientIp(request));
    return okResponse({ deleted: true });
  } catch (error) {
    return toErrorResponse(error);
  }
}
