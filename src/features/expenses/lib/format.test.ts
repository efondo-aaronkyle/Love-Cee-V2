import { describe, expect, it } from "vitest";
import {
  computeProfitSummary,
  formatExpenseDateLabel,
  formatSignedMoney,
} from "./format";
import { createExpenseSchema } from "@/features/expenses/schemas";

describe("Expenses profit calculation & formatting", () => {
  it("computes exact integer net profit and 1-decimal profit margin", () => {
    // ₱10,000 sales - ₱3,500 expenses = ₱6,500 profit (65.0%)
    const profitable = computeProfitSummary(1_000_000, 350_000);
    expect(profitable.netProfitCents).toBe(650_000);
    expect(profitable.profitMarginPercent).toBe(65);
    expect(profitable.isProfitable).toBe(true);

    // Loss scenario: ₱2,000 sales - ₱3,500 expenses = -₱1,500 (-75.0%)
    const loss = computeProfitSummary(200_000, 350_000);
    expect(loss.netProfitCents).toBe(-150_000);
    expect(loss.profitMarginPercent).toBe(-75);
    expect(loss.isProfitable).toBe(false);

    // Zero sales should never divide by zero
    const zeroSales = computeProfitSummary(0, 120_000);
    expect(zeroSales.netProfitCents).toBe(-120_000);
    expect(zeroSales.profitMarginPercent).toBe(0);
  });

  it("formats signed PHP currency and business dates cleanly", () => {
    expect(formatSignedMoney(125_000)).toBe("₱1,250.00");
    expect(formatSignedMoney(-45_050)).toBe("−₱450.50");
    expect(formatExpenseDateLabel("2026-12-21")).toBe("Dec 21, 2026");
  });

  it("validates expense input payloads strictly", () => {
    expect(
      createExpenseSchema.safeParse({
        title: "Couverture Chocolate Restock",
        category: "ingredients",
        paymentMethod: "gcash",
        amountCents: 185_000,
        expenseDate: "2026-12-21",
        vendor: "All About Baking",
      }).success,
    ).toBe(true);

    // Reject ₱0 expense
    expect(
      createExpenseSchema.safeParse({
        title: "Free item",
        category: "other",
        paymentMethod: "cash",
        amountCents: 0,
        expenseDate: "2026-12-21",
      }).success,
    ).toBe(false);

    // Reject invalid date format
    expect(
      createExpenseSchema.safeParse({
        title: "Ribbon Roll",
        category: "packaging",
        paymentMethod: "cash",
        amountCents: 25_000,
        expenseDate: "12/21/2026",
      }).success,
    ).toBe(false);
  });
});
