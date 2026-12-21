import { enableTotpSchema } from "@/features/account/schemas";
import { assertSameOrigin, getClientIp } from "@/server/auth/origin";
import { requireAuth } from "@/server/auth/session";
import {
  ValidationError,
  okResponse,
  toErrorResponse,
} from "@/server/errors/app-error";
import { confirmAndEnableTotp } from "@/server/services/security.service";

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    const actor = await requireAuth();

    const body: unknown = await request.json().catch(() => null);
    const parsed = enableTotpSchema.safeParse(body);
    if (!parsed.success) {
      const fieldErrors: Record<string, string[]> = {};
      for (const issue of parsed.error.issues) {
        const key = String(issue.path[0] ?? "code");
        fieldErrors[key] = [...(fieldErrors[key] ?? []), issue.message];
      }
      throw new ValidationError("Enter a valid 6-digit code", fieldErrors);
    }

    const result = await confirmAndEnableTotp(
      actor,
      parsed.data.code,
      getClientIp(request),
    );
    return okResponse(result);
  } catch (error) {
    return toErrorResponse(error);
  }
}
