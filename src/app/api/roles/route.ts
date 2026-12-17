import { createRoleSchema } from "@/features/roles/schemas";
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
  createRole,
  listRolesAndPermissions,
} from "@/server/services/role.service";

export async function GET() {
  try {
    await requireAnyPermission([
      PERMISSIONS.ROLES_VIEW,
      PERMISSIONS.USERS_CREATE,
      PERMISSIONS.USERS_UPDATE,
    ]);

    const data = await listRolesAndPermissions();
    return okResponse(data);
  } catch (error) {
    return toErrorResponse(error);
  }
}

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    const actor = await requirePermission(PERMISSIONS.ROLES_CREATE);

    const body: unknown = await request.json().catch(() => null);
    const input = parseOrThrow(createRoleSchema, body);

    const role = await createRole(input, actor, getClientIp(request));
    return okResponse({ role }, 201);
  } catch (error) {
    return toErrorResponse(error);
  }
}
