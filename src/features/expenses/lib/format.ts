import type {
  ExpenseCategory,
  ExpensePaymentMethod,
} from "@/features/expenses/schemas";
import { formatMoney } from "@/lib/money";

export const EXPENSE_CATEGORY_META: Record<
  ExpenseCategory,
  {
    label: string;
    description: string;
    badgeClass: string;
    barClass: string;
  }
> = {
  ingredients: {
    label: "Ingredients",
    description: "Butter, chocolate, flour & toppings",
    badgeClass: "border-primary/25 bg-primary/10 text-primary",
    barClass: "bg-primary",
  },
  packaging: {
    label: "Packaging",
    description: "Cookie boxes, liners, bags & ribbons",
    badgeClass: "border-accent bg-accent/45 text-accent-foreground",
    barClass: "bg-accent",
  },
  booth_rent: {
    label: "Booth & Rent",
    description: "Pop-up stall fees & space rent",
    badgeClass:
      "border-status-low/30 bg-status-low/12 text-status-low",
    barClass: "bg-status-low",
  },
  delivery: {
    label: "Delivery & Riders",
    description: "Lalamove, courier & rider fees",
    badgeClass:
      "border-status-healthy/25 bg-status-healthy/10 text-status-healthy",
    barClass: "bg-status-healthy",
  },
  utilities: {
    label: "Utilities & Bills",
    description: "Electricity, oven gas, water & Wi-Fi",
    badgeClass: "border-border bg-secondary text-foreground",
    barClass: "bg-muted-foreground/65",
  },
  other: {
    label: "Other Costs",
    description: "Tools, cleaning & misc supplies",
    badgeClass: "border-border bg-secondary text-muted-foreground",
    barClass: "bg-muted-foreground/45",
  },
};

export const EXPENSE_PAYMENT_LABELS: Record<ExpensePaymentMethod, string> = {
  cash: "Cash",
  gcash: "GCash",
  bank_transfer: "Bank Transfer",
};

export interface ProfitCalculation {
  grossSalesCents: number;
  totalExpensesCents: number;
  netProfitCents: number;
  profitMarginPercent: number;
  isProfitable: boolean;
}

/**
 * Pure integer minor-unit Net Profit and Profit Margin calculation.
 * `netProfitCents` may be negative when expenses exceed sales for the selected range.
 */
export function computeProfitSummary(
  grossSalesCents: number,
  totalExpensesCents: number,
): ProfitCalculation {
  const safeSales = Math.max(0, Math.trunc(grossSalesCents));
  const safeExpenses = Math.max(0, Math.trunc(totalExpensesCents));
  const netProfitCents = safeSales - safeExpenses;

  const profitMarginPercent =
    safeSales > 0
      ? Math.round((netProfitCents / safeSales) * 1000) / 10
      : 0;

  return {
    grossSalesCents: safeSales,
    totalExpensesCents: safeExpenses,
    netProfitCents,
    profitMarginPercent,
    isProfitable: netProfitCents >= 0,
  };
}

/**
 * Formats signed integer minor units cleanly (e.g. `-25000` -> `−₱250.00`).
 */
export function formatSignedMoney(minorUnits: number): string {
  if (minorUnits < 0) {
    return `−${formatMoney(Math.abs(minorUnits))}`;
  }
  return formatMoney(minorUnits);
}

export function formatExpenseDateLabel(dateStr: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr);
  if (!match) return dateStr;
  const date = new Date(
    Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])),
  );
  return new Intl.DateTimeFormat("en-US", {
    timeZone: "UTC",
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(date);
}
