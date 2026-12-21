import { changePasswordSchema } from "@/features/account/schemas";
import { assertSameOrigin, getClientIp } from "@/server/auth/origin";
import { requireAuth } from "@/server/auth/session";
import {
  ValidationError,
  okResponse,
  toErrorResponse,
} from "@/server/errors/app-error";
import { changeOwnPassword } from "@/server/services/security.service";

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    const actor = await requireAuth();

    const body = (await request.json().catch(() => null)) as Record<
      string,
      unknown
    > | null;
    const parsed = changePasswordSchema.safeParse(
      body
        ? {
            ...body,
            revokeOtherSessions:
              body.revokeOtherSessions === undefined
                ? true
                : body.revokeOtherSessions,
          }
        : null,
    );

    if (!parsed.success) {
      const fieldErrors: Record<string, string[]> = {};
      for (const issue of parsed.error.issues) {
        const key = String(issue.path[0] ?? "form");
        fieldErrors[key] = [...(fieldErrors[key] ?? []), issue.message];
      }
      throw new ValidationError("Please check your password fields", fieldErrors);
    }

    const result = await changeOwnPassword(
      actor,
      parsed.data,
      getClientIp(request),
    );
    return okResponse(result);
  } catch (error) {
    return toErrorResponse(error);
  }
}
