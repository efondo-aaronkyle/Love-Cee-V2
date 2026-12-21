import {
  createExpenseSchema,
  expenseListQuerySchema,
} from "@/features/expenses/schemas";
import { PERMISSIONS } from "@/lib/permissions";
import { assertSameOrigin, getClientIp } from "@/server/auth/origin";
import { requirePermission } from "@/server/auth/session";
import {
  okResponse,
  parseOrThrow,
  toErrorResponse,
} from "@/server/errors/app-error";
import { createExpense, listExpenses } from "@/server/services/expense.service";

export async function GET(request: Request) {
  try {
    await requirePermission(PERMISSIONS.EXPENSES_VIEW);

    const { searchParams } = new URL(request.url);
    const query = parseOrThrow(expenseListQuerySchema, {
      search: searchParams.get("search") ?? undefined,
      category: searchParams.get("category") ?? undefined,
      paymentMethod: searchParams.get("paymentMethod") ?? undefined,
      from: searchParams.get("from") ?? undefined,
      to: searchParams.get("to") ?? undefined,
    });

    const data = await listExpenses(query);
    return okResponse(data);
  } catch (error) {
    return toErrorResponse(error);
  }
}

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    const actor = await requirePermission(PERMISSIONS.EXPENSES_MANAGE);

    const body: unknown = await request.json().catch(() => null);
    const input = parseOrThrow(createExpenseSchema, body);

    const expense = await createExpense(input, actor, getClientIp(request));
    return okResponse({ expense }, 201);
  } catch (error) {
    return toErrorResponse(error);
  }
}
