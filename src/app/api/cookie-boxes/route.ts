import { cookieBoxListQuerySchema } from "@/features/cookie-boxes/schemas";
import { PERMISSIONS } from "@/lib/permissions";
import { requireAnyPermission } from "@/server/auth/session";
import {
  okResponse,
  parseOrThrow,
  toErrorResponse,
} from "@/server/errors/app-error";
import { listCookieBoxes } from "@/server/services/cookie-box.service";

export async function GET(request: Request) {
  try {
    await requireAnyPermission([
      PERMISSIONS.PRODUCTS_VIEW,
      PERMISSIONS.ORDERS_CREATE,
    ]);

    const { searchParams } = new URL(request.url);
    const query = parseOrThrow(cookieBoxListQuerySchema, {
      search: searchParams.get("search") ?? undefined,
      status: searchParams.get("status") ?? undefined,
    });

    const data = await listCookieBoxes(query);
    return okResponse(data);
  } catch (error) {
    return toErrorResponse(error);
  }
}
