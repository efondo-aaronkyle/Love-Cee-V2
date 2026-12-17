import {
  createUserSchema,
  userListQuerySchema,
} from "@/features/users/schemas";
import { PERMISSIONS } from "@/lib/permissions";
import { assertSameOrigin, getClientIp } from "@/server/auth/origin";
import { requirePermission } from "@/server/auth/session";
import {
  okResponse,
  parseOrThrow,
  toErrorResponse,
} from "@/server/errors/app-error";
import { createUser, listUsers } from "@/server/services/user.service";

export async function GET(request: Request) {
  try {
    await requirePermission(PERMISSIONS.USERS_VIEW);

    const { searchParams } = new URL(request.url);
    const query = parseOrThrow(userListQuerySchema, {
      search: searchParams.get("search") ?? undefined,
      status: searchParams.get("status") ?? undefined,
    });

    const data = await listUsers(query);
    return okResponse(data);
  } catch (error) {
    return toErrorResponse(error);
  }
}

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    const actor = await requirePermission(PERMISSIONS.USERS_CREATE);

    const body: unknown = await request.json().catch(() => null);
    const input = parseOrThrow(createUserSchema, body);

    const user = await createUser(input, actor, getClientIp(request));
    return okResponse({ user }, 201);
  } catch (error) {
    return toErrorResponse(error);
  }
}
