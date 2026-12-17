import { updateUserSchema } from "@/features/users/schemas";
import { PERMISSIONS } from "@/lib/permissions";
import { assertSameOrigin, getClientIp } from "@/server/auth/origin";
import { requirePermission } from "@/server/auth/session";
import {
  okResponse,
  parseOrThrow,
  parsePositiveIntId,
  toErrorResponse,
} from "@/server/errors/app-error";
import { deactivateUser, updateUser } from "@/server/services/user.service";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function PATCH(request: Request, context: RouteContext) {
  try {
    assertSameOrigin(request);
    const actor = await requirePermission(PERMISSIONS.USERS_UPDATE);
    const { id } = await context.params;
    const userId = parsePositiveIntId(id, "user ID");

    const body: unknown = await request.json().catch(() => null);
    const input = parseOrThrow(updateUserSchema, body);

    const user = await updateUser(userId, input, actor, getClientIp(request));
    return okResponse({ user });
  } catch (error) {
    return toErrorResponse(error);
  }
}

export async function DELETE(request: Request, context: RouteContext) {
  try {
    assertSameOrigin(request);
    const actor = await requirePermission(PERMISSIONS.USERS_DELETE);
    const { id } = await context.params;
    const userId = parsePositiveIntId(id, "user ID");

    const user = await deactivateUser(userId, actor, getClientIp(request));
    return okResponse({ user });
  } catch (error) {
    return toErrorResponse(error);
  }
}
