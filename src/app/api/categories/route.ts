import { PERMISSIONS } from "@/lib/permissions";
import { requirePermission } from "@/server/auth/session";
import { okResponse, toErrorResponse } from "@/server/errors/app-error";
import { listCategories } from "@/server/services/product.service";

export async function GET() {
  try {
    await requirePermission(PERMISSIONS.PRODUCTS_VIEW);
    const categories = await listCategories();
    return okResponse({ items: categories });
  } catch (error) {
    return toErrorResponse(error);
  }
}
