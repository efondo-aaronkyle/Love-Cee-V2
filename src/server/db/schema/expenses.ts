import { sql } from "drizzle-orm";
import {
  check,
  index,
  int,
  mysqlEnum,
  mysqlTable,
  timestamp,
  varchar,
} from "drizzle-orm/mysql-core";
import { users } from "./auth";

export const expenseCategoryValues = [
  "ingredients",
  "packaging",
  "booth_rent",
  "delivery",
  "utilities",
  "other",
] as const;
export type ExpenseCategory = (typeof expenseCategoryValues)[number];

export const expensePaymentMethodValues = [
  "cash",
  "gcash",
  "bank_transfer",
] as const;
export type ExpensePaymentMethod = (typeof expensePaymentMethodValues)[number];

export const expenses = mysqlTable(
  "expenses",
  {
    id: int("id", { unsigned: true }).autoincrement().primaryKey(),
    title: varchar("title", { length: 160 }).notNull(),
    category: mysqlEnum("category", expenseCategoryValues)
      .default("ingredients")
      .notNull(),
    paymentMethod: mysqlEnum("payment_method", expensePaymentMethodValues)
      .default("cash")
      .notNull(),
    // Canonical integer minor units (centavos) to match orders and prevent float drift.
    amountCents: int("amount_cents", { unsigned: true }).notNull(),
    // Stored as YYYY-MM-DD in SHOP_TIMEZONE so expense dates match business-day reports.
    expenseDate: varchar("expense_date", { length: 10 }).notNull(),
    vendor: varchar("vendor", { length: 120 }),
    notes: varchar("notes", { length: 500 }),
    recordedById: int("recorded_by_id", { unsigned: true }).references(
      () => users.id,
      { onDelete: "set null" },
    ),
    deletedAt: timestamp("deleted_at"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at").defaultNow().onUpdateNow().notNull(),
  },
  (table) => [
    index("idx_expenses_date").on(table.expenseDate),
    index("idx_expenses_category_date").on(table.category, table.expenseDate),
    index("idx_expenses_recorded_by").on(table.recordedById),
    check("chk_expenses_amount_positive", sql`${table.amountCents} > 0`),
  ],
);

export type Expense = typeof expenses.$inferSelect;
export type NewExpense = typeof expenses.$inferInsert;
