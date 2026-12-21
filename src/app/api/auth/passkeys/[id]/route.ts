import { passkeyNameSchema } from "@/features/account/schemas";
import { assertSameOrigin, getClientIp } from "@/server/auth/origin";
import { requireAuth } from "@/server/auth/session";
import {
  ValidationError,
  okResponse,
  toErrorResponse,
} from "@/server/errors/app-error";
import {
  deletePasskey,
  renamePasskey,
} from "@/server/services/security.service";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function PATCH(request: Request, context: RouteContext) {
  try {
    assertSameOrigin(request);
    const actor = await requireAuth();
    const { id } = await context.params;
    const passkeyId = decodeURIComponent(id);

    const body: unknown = await request.json().catch(() => null);
    const parsed = passkeyNameSchema.safeParse(body);
    if (!parsed.success) {
      throw new ValidationError(
        parsed.error.issues[0]?.message ?? "Invalid passkey name",
      );
    }

    const passkey = await renamePasskey(
      actor,
      passkeyId,
      parsed.data.name,
      getClientIp(request),
    );
    return okResponse({ passkey });
  } catch (error) {
    return toErrorResponse(error);
  }
}

export async function DELETE(request: Request, context: RouteContext) {
  try {
    assertSameOrigin(request);
    const actor = await requireAuth();
    const { id } = await context.params;
    const passkeyId = decodeURIComponent(id);

    await deletePasskey(actor, passkeyId, getClientIp(request));
    return okResponse({ deleted: true });
  } catch (error) {
    return toErrorResponse(error);
  }
}
