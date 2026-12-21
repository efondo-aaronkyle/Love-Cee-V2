import { z } from "zod";
import { dateRangeQuerySchema } from "@/lib/date-range";

export const expenseCategories = [
  "ingredients",
  "packaging",
  "booth_rent",
  "delivery",
  "utilities",
  "other",
] as const;
export type ExpenseCategory = (typeof expenseCategories)[number];

export const expenseCategoryFilterValues = [
  "all",
  ...expenseCategories,
] as const;
export type ExpenseCategoryFilter =
  (typeof expenseCategoryFilterValues)[number];

export const expensePaymentMethods = [
  "cash",
  "gcash",
  "bank_transfer",
] as const;
export type ExpensePaymentMethod = (typeof expensePaymentMethods)[number];

export const expensePaymentMethodFilterValues = [
  "all",
  ...expensePaymentMethods,
] as const;
export type ExpensePaymentMethodFilter =
  (typeof expensePaymentMethodFilterValues)[number];

const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

function normalizeOptionalString(val: string | null | undefined): string | null {
  if (!val) return null;
  const trimmed = val.trim();
  return trimmed.length > 0 ? trimmed : null;
}

export const expenseListQuerySchema = dateRangeQuerySchema.extend({
  search: z.string().trim().max(120).optional().default(""),
  category: z.enum(expenseCategoryFilterValues).optional().default("all"),
  paymentMethod: z
    .enum(expensePaymentMethodFilterValues)
    .optional()
    .default("all"),
});

export type ExpenseListQuery = z.infer<typeof expenseListQuerySchema>;

const expenseBaseSchema = z.object({
  title: z
    .string()
    .trim()
    .min(2, "Expense name must be at least 2 characters")
    .max(160, "Expense name must be 160 characters or fewer"),
  category: z.enum(expenseCategories).default("ingredients"),
  paymentMethod: z.enum(expensePaymentMethods).default("cash"),
  amountCents: z
    .number()
    .int("Amount must be in integer minor units")
    .min(1, "Amount must be greater than ₱0.00")
    .max(100_000_000, "Amount is too large"),
  expenseDate: z
    .string()
    .trim()
    .regex(DATE_REGEX, "Choose a valid date (YYYY-MM-DD)"),
  vendor: z
    .string()
    .trim()
    .max(120, "Supplier name must be 120 characters or fewer")
    .nullable()
    .optional()
    .transform(normalizeOptionalString),
  notes: z
    .string()
    .trim()
    .max(500, "Notes must be 500 characters or fewer")
    .nullable()
    .optional()
    .transform(normalizeOptionalString),
});

export const createExpenseSchema = expenseBaseSchema;
export const updateExpenseSchema = expenseBaseSchema;

export type CreateExpenseInput = z.infer<typeof createExpenseSchema>;
export type UpdateExpenseInput = z.infer<typeof updateExpenseSchema>;
