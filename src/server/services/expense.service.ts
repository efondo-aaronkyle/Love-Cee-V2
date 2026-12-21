import "server-only";
import {
  and,
  desc,
  eq,
  gte,
  isNull,
  like,
  lt,
  lte,
  or,
  sql,
} from "drizzle-orm";
import { computeProfitSummary } from "@/features/expenses/lib/format";
import type {
  CreateExpenseInput,
  ExpenseCategory,
  ExpenseListQuery,
  UpdateExpenseInput,
} from "@/features/expenses/schemas";
import type {
  ExpenseCategoryBreakdown,
  ExpenseItem,
  ExpenseListResponse,
} from "@/features/expenses/types";
import { resolveBusinessDateBounds } from "@/lib/date-range";
import { getServerEnv } from "@/lib/env";
import type { AuthActor } from "@/server/auth/session";
import { getDb } from "@/server/db";
import { expenses, orders, users } from "@/server/db/schema";
import { NotFoundError } from "@/server/errors/app-error";
import { recordAuditLog } from "@/server/services/audit.service";

interface RawExpenseRow {
  id: number;
  title: string;
  category: ExpenseCategory;
  paymentMethod: "cash" | "gcash" | "bank_transfer";
  amountCents: number;
  expenseDate: string;
  vendor: string | null;
  notes: string | null;
  recordedByName: string | null;
  createdAt: Date;
  updatedAt: Date;
}

function toExpenseItem(row: RawExpenseRow): ExpenseItem {
  return {
    id: row.id,
    title: row.title,
    category: row.category,
    paymentMethod: row.paymentMethod,
    amountCents: row.amountCents,
    expenseDate: row.expenseDate,
    vendor: row.vendor,
    notes: row.notes,
    recordedByName: row.recordedByName,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

/**
 * Computes total non-deleted bakery expenses in integer minor units for a business date range.
 * Reused by Sales Report and Expenses Profit Summary to keep profit metrics 100% consistent.
 */
export async function getExpensesTotalForDateRange(range: {
  from?: string;
  to?: string;
}): Promise<{ totalExpensesCents: number; expenseCount: number }> {
  const db = getDb();
  const conditions = [isNull(expenses.deletedAt)];

  if (range.from) {
    conditions.push(gte(expenses.expenseDate, range.from));
  }
  if (range.to) {
    conditions.push(lte(expenses.expenseDate, range.to));
  }

  const [row] = await db
    .select({
      totalExpensesCents: sql<number>`coalesce(sum(${expenses.amountCents}), 0)`,
      expenseCount: sql<number>`count(*)`,
    })
    .from(expenses)
    .where(and(...conditions));

  return {
    totalExpensesCents: Number(row?.totalExpensesCents ?? 0),
    expenseCount: Number(row?.expenseCount ?? 0),
  };
}

export async function listExpenses(
  query: ExpenseListQuery,
): Promise<ExpenseListResponse> {
  const db = getDb();
  const { SHOP_TIMEZONE } = getServerEnv();
  const { startUtc, endUtcExclusive } = resolveBusinessDateBounds(
    query.from,
    query.to,
    SHOP_TIMEZONE,
  );

  // Table filter conditions (includes search, category, paymentMethod, date range)
  const itemConditions = [isNull(expenses.deletedAt)];
  if (query.from) itemConditions.push(gte(expenses.expenseDate, query.from));
  if (query.to) itemConditions.push(lte(expenses.expenseDate, query.to));
  if (query.category !== "all") {
    itemConditions.push(eq(expenses.category, query.category));
  }
  if (query.paymentMethod !== "all") {
    itemConditions.push(eq(expenses.paymentMethod, query.paymentMethod));
  }
  if (query.search) {
    const pattern = `%${query.search}%`;
    itemConditions.push(
      or(
        like(expenses.title, pattern),
        like(expenses.vendor, pattern),
        like(expenses.notes, pattern),
      )!,
    );
  }

  // Date-range-only conditions for overall Sales vs Expenses profit KPIs
  const dateExpenseConditions = [isNull(expenses.deletedAt)];
  if (query.from) {
    dateExpenseConditions.push(gte(expenses.expenseDate, query.from));
  }
  if (query.to) {
    dateExpenseConditions.push(lte(expenses.expenseDate, query.to));
  }

  const orderConditions = [eq(orders.status, "completed")];
  if (startUtc) orderConditions.push(gte(orders.createdAt, startUtc));
  if (endUtcExclusive) orderConditions.push(lt(orders.createdAt, endUtcExclusive));

  const [itemRows, categoryRows, salesRow] = await Promise.all([
    db
      .select({
        id: expenses.id,
        title: expenses.title,
        category: expenses.category,
        paymentMethod: expenses.paymentMethod,
        amountCents: expenses.amountCents,
        expenseDate: expenses.expenseDate,
        vendor: expenses.vendor,
        notes: expenses.notes,
        recordedByName: users.fullName,
        createdAt: expenses.createdAt,
        updatedAt: expenses.updatedAt,
      })
      .from(expenses)
      .leftJoin(users, eq(expenses.recordedById, users.id))
      .where(and(...itemConditions))
      .orderBy(desc(expenses.expenseDate), desc(expenses.id)),
    db
      .select({
        category: expenses.category,
        totalCents: sql<number>`coalesce(sum(${expenses.amountCents}), 0)`,
        count: sql<number>`count(*)`,
      })
      .from(expenses)
      .where(and(...dateExpenseConditions))
      .groupBy(expenses.category),
    db
      .select({
        grossSalesCents: sql<number>`coalesce(sum(${orders.totalCents}), 0)`,
      })
      .from(orders)
      .where(and(...orderConditions)),
  ]);

  let totalExpensesCents = 0;
  let expenseCount = 0;
  for (const row of categoryRows) {
    totalExpensesCents += Number(row.totalCents ?? 0);
    expenseCount += Number(row.count ?? 0);
  }

  const grossSalesCents = Number(salesRow[0]?.grossSalesCents ?? 0);
  const profit = computeProfitSummary(grossSalesCents, totalExpensesCents);

  const byCategory: ExpenseCategoryBreakdown[] = categoryRows
    .map((row) => {
      const totalCents = Number(row.totalCents ?? 0);
      const sharePercent =
        totalExpensesCents > 0
          ? Math.round((totalCents / totalExpensesCents) * 1000) / 10
          : 0;
      return {
        category: row.category,
        totalCents,
        count: Number(row.count ?? 0),
        sharePercent,
      };
    })
    .sort((a, b) => b.totalCents - a.totalCents);

  return {
    items: itemRows.map(toExpenseItem),
    summary: {
      grossSalesCents: profit.grossSalesCents,
      totalExpensesCents: profit.totalExpensesCents,
      netProfitCents: profit.netProfitCents,
      profitMarginPercent: profit.profitMarginPercent,
      expenseCount,
      byCategory,
    },
  };
}

async function fetchExpenseById(id: number): Promise<ExpenseItem> {
  const db = getDb();
  const [row] = await db
    .select({
      id: expenses.id,
      title: expenses.title,
      category: expenses.category,
      paymentMethod: expenses.paymentMethod,
      amountCents: expenses.amountCents,
      expenseDate: expenses.expenseDate,
      vendor: expenses.vendor,
      notes: expenses.notes,
      recordedByName: users.fullName,
      createdAt: expenses.createdAt,
      updatedAt: expenses.updatedAt,
    })
    .from(expenses)
    .leftJoin(users, eq(expenses.recordedById, users.id))
    .where(and(eq(expenses.id, id), isNull(expenses.deletedAt)))
    .limit(1);

  if (!row) {
    throw new NotFoundError("Expense not found");
  }

  return toExpenseItem(row);
}

export async function createExpense(
  input: CreateExpenseInput,
  actor: AuthActor,
  ipAddress: string | null,
): Promise<ExpenseItem> {
  const db = getDb();

  const createdId = await db.transaction(async (tx) => {
    const [inserted] = await tx
      .insert(expenses)
      .values({
        title: input.title,
        category: input.category,
        paymentMethod: input.paymentMethod,
        amountCents: input.amountCents,
        expenseDate: input.expenseDate,
        vendor: input.vendor,
        notes: input.notes,
        recordedById: actor.id,
      })
      .$returningId();

    await recordAuditLog(tx, {
      userId: actor.id,
      module: "expenses",
      action: "create",
      entityId: inserted.id,
      summary: `Logged expense "${input.title}" (${input.expenseDate})`,
      metadata: {
        title: input.title,
        category: input.category,
        paymentMethod: input.paymentMethod,
        amountCents: input.amountCents,
        expenseDate: input.expenseDate,
        vendor: input.vendor,
      },
      ipAddress,
    });

    return inserted.id;
  });

  return fetchExpenseById(createdId);
}

export async function updateExpense(
  expenseId: number,
  input: UpdateExpenseInput,
  actor: AuthActor,
  ipAddress: string | null,
): Promise<ExpenseItem> {
  const db = getDb();

  const [existing] = await db
    .select()
    .from(expenses)
    .where(and(eq(expenses.id, expenseId), isNull(expenses.deletedAt)))
    .limit(1);

  if (!existing) {
    throw new NotFoundError("Expense not found");
  }

  await db.transaction(async (tx) => {
    await tx
      .update(expenses)
      .set({
        title: input.title,
        category: input.category,
        paymentMethod: input.paymentMethod,
        amountCents: input.amountCents,
        expenseDate: input.expenseDate,
        vendor: input.vendor,
        notes: input.notes,
      })
      .where(eq(expenses.id, expenseId));

    await recordAuditLog(tx, {
      userId: actor.id,
      module: "expenses",
      action: "update",
      entityId: expenseId,
      summary: `Updated expense "${input.title}" (${input.expenseDate})`,
      metadata: {
        title: input.title,
        category: input.category,
        paymentMethod: input.paymentMethod,
        amountCents: input.amountCents,
        expenseDate: input.expenseDate,
      },
      ipAddress,
    });
  });

  return fetchExpenseById(expenseId);
}

export async function deleteExpense(
  expenseId: number,
  actor: AuthActor,
  ipAddress: string | null,
): Promise<void> {
  const db = getDb();

  const [existing] = await db
    .select()
    .from(expenses)
    .where(and(eq(expenses.id, expenseId), isNull(expenses.deletedAt)))
    .limit(1);

  if (!existing) {
    throw new NotFoundError("Expense not found");
  }

  await db.transaction(async (tx) => {
    await tx
      .update(expenses)
      .set({ deletedAt: new Date() })
      .where(eq(expenses.id, expenseId));

    await recordAuditLog(tx, {
      userId: actor.id,
      module: "expenses",
      action: "delete",
      entityId: expenseId,
      summary: `Removed expense "${existing.title}" (${existing.expenseDate})`,
      metadata: {
        title: existing.title,
        category: existing.category,
        amountCents: existing.amountCents,
        expenseDate: existing.expenseDate,
      },
      ipAddress,
    });
  });
}
