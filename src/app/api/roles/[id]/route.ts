import { updateRoleSchema } from "@/features/roles/schemas";
import { PERMISSIONS } from "@/lib/permissions";
import { assertSameOrigin, getClientIp } from "@/server/auth/origin";
import { requirePermission } from "@/server/auth/session";
import {
  okResponse,
  parseOrThrow,
  parsePositiveIntId,
  toErrorResponse,
} from "@/server/errors/app-error";
import { deleteRole, updateRole } from "@/server/services/role.service";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function PATCH(request: Request, context: RouteContext) {
  try {
    assertSameOrigin(request);
    const actor = await requirePermission(PERMISSIONS.ROLES_UPDATE);
    const { id } = await context.params;
    const roleId = parsePositiveIntId(id, "role ID");

    const body: unknown = await request.json().catch(() => null);
    const input = parseOrThrow(updateRoleSchema, body);

    const role = await updateRole(roleId, input, actor, getClientIp(request));
    return okResponse({ role });
  } catch (error) {
    return toErrorResponse(error);
  }
}

export async function DELETE(request: Request, context: RouteContext) {
  try {
    assertSameOrigin(request);
    const actor = await requirePermission(PERMISSIONS.ROLES_DELETE);
    const { id } = await context.params;
    const roleId = parsePositiveIntId(id, "role ID");

    await deleteRole(roleId, actor, getClientIp(request));
    return okResponse({ deleted: true });
  } catch (error) {
    return toErrorResponse(error);
  }
}
