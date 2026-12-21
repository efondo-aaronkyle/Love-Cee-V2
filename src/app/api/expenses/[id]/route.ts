import { updateExpenseSchema } from "@/features/expenses/schemas";
import { PERMISSIONS } from "@/lib/permissions";
import { assertSameOrigin, getClientIp } from "@/server/auth/origin";
import { requirePermission } from "@/server/auth/session";
import {
  ValidationError,
  okResponse,
  parseOrThrow,
  toErrorResponse,
} from "@/server/errors/app-error";
import {
  deleteExpense,
  updateExpense,
} from "@/server/services/expense.service";

interface RouteContext {
  params: Promise<{ id: string }>;
}

function parseExpenseId(rawId: string): number {
  const id = Number(rawId);
  if (!Number.isSafeInteger(id) || id <= 0) {
    throw new ValidationError("Invalid expense ID");
  }
  return id;
}

export async function PATCH(request: Request, context: RouteContext) {
  try {
    assertSameOrigin(request);
    const actor = await requirePermission(PERMISSIONS.EXPENSES_MANAGE);
    const { id } = await context.params;
    const expenseId = parseExpenseId(id);

    const body: unknown = await request.json().catch(() => null);
    const input = parseOrThrow(updateExpenseSchema, body);

    const expense = await updateExpense(
      expenseId,
      input,
      actor,
      getClientIp(request),
    );
    return okResponse({ expense });
  } catch (error) {
    return toErrorResponse(error);
  }
}

export async function DELETE(request: Request, context: RouteContext) {
  try {
    assertSameOrigin(request);
    const actor = await requirePermission(PERMISSIONS.EXPENSES_MANAGE);
    const { id } = await context.params;
    const expenseId = parseExpenseId(id);

    await deleteExpense(expenseId, actor, getClientIp(request));
    return okResponse({ deleted: true });
  } catch (error) {
    return toErrorResponse(error);
  }
}
