import { confirmPasswordSchema } from "@/features/account/schemas";
import { assertSameOrigin, getClientIp } from "@/server/auth/origin";
import { requireAuth } from "@/server/auth/session";
import {
  ValidationError,
  okResponse,
  toErrorResponse,
} from "@/server/errors/app-error";
import { regenerateRecoveryCodes } from "@/server/services/security.service";

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    const actor = await requireAuth();

    const body: unknown = await request.json().catch(() => null);
    const parsed = confirmPasswordSchema.safeParse(body);
    if (!parsed.success) {
      const fieldErrors: Record<string, string[]> = {};
      for (const issue of parsed.error.issues) {
        const key = String(issue.path[0] ?? "currentPassword");
        fieldErrors[key] = [...(fieldErrors[key] ?? []), issue.message];
      }
      throw new ValidationError(
        "Confirm your current password to generate new backup codes",
        fieldErrors,
      );
    }

    const result = await regenerateRecoveryCodes(
      actor,
      parsed.data.currentPassword,
      getClientIp(request),
    );
    return okResponse(result);
  } catch (error) {
    return toErrorResponse(error);
  }
}
