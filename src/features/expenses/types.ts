import type { ExpenseCategory, ExpensePaymentMethod } from "./schemas";

export interface ExpenseItem {
  id: number;
  title: string;
  category: ExpenseCategory;
  paymentMethod: ExpensePaymentMethod;
  amountCents: number;
  expenseDate: string; // YYYY-MM-DD
  vendor: string | null;
  notes: string | null;
  recordedByName: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ExpenseCategoryBreakdown {
  category: ExpenseCategory;
  totalCents: number;
  count: number;
  sharePercent: number;
}

export interface ExpenseProfitSummary {
  grossSalesCents: number;
  totalExpensesCents: number;
  netProfitCents: number;
  profitMarginPercent: number;
  expenseCount: number;
  byCategory: ExpenseCategoryBreakdown[];
}

export interface ExpenseListResponse {
  items: ExpenseItem[];
  summary: ExpenseProfitSummary;
}
