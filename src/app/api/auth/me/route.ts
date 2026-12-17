import { requireAuth } from "@/server/auth/session";
import { okResponse, toErrorResponse } from "@/server/errors/app-error";

export async function GET() {
  try {
    const actor = await requireAuth();
    return okResponse({
      user: {
        id: actor.id,
        fullName: actor.fullName,
        username: actor.username,
        email: actor.email,
        role: actor.role,
        permissions: actor.permissions,
      },
    });
  } catch (error) {
    return toErrorResponse(error);
  }
}
