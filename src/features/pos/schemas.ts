import { z } from "zod";
import {
  addMinorUnits,
  calculateChange,
  multiplyMinorUnits,
  type ChangeCalculation,
} from "@/lib/money";

export const paymentMethods = ["cash", "gcash", "card"] as const;
export type PaymentMethodOption = (typeof paymentMethods)[number];

export const orderItemInputSchema = z.object({
  productId: z.number().int().positive("Invalid product ID"),
  quantity: z
    .number()
    .int("Quantity must be a whole number")
    .min(1, "Quantity must be at least 1")
    .max(10_000, "Quantity exceeds maximum per line"),
});

export const createOrderSchema = z.object({
  idempotencyKey: z
    .string()
    .trim()
    .min(8, "Idempotency key is required")
    .max(64, "Idempotency key is too long"),
  paymentMethod: z.enum(paymentMethods).default("cash"),
  discountCents: z
    .number()
    .int("Discount must be in integer minor units")
    .min(0, "Discount cannot be negative")
    .max(100_000_000, "Discount is too large")
    .default(0),
  tenderedCents: z
    .number()
    .int("Tendered amount must be in integer minor units")
    .min(0, "Tendered amount cannot be negative")
    .max(100_000_000, "Tendered amount is too large"),
  customerName: z
    .string()
    .trim()
    .max(120, "Customer name is too long")
    .nullable()
    .optional()
    .transform((val) => (val && val.length > 0 ? val : null)),
  notes: z
    .string()
    .trim()
    .max(255, "Notes must be 255 characters or fewer")
    .nullable()
    .optional()
    .transform((val) => (val && val.length > 0 ? val : null)),
  items: z
    .array(orderItemInputSchema)
    .min(1, "Add at least one item to checkout")
    .max(100, "Too many items in a single order"),
});

export type CreateOrderInput = z.infer<typeof createOrderSchema>;

export interface CartMathLine {
  unitPriceCents: number;
  quantity: number;
}

export interface CartSummaryMath {
  itemCount: number;
  subtotalCents: number;
  discountCents: number;
  totalCents: number;
  change: ChangeCalculation;
}

/**
 * Pure integer minor-unit cart totals helper shared between POS UI and tests.
 */
export function computeCartSummary(
  lines: readonly CartMathLine[],
  discountCents: number,
  tenderedCents: number,
): CartSummaryMath {
  const lineTotals = lines.map((line) =>
    multiplyMinorUnits(line.unitPriceCents, line.quantity),
  );
  const itemCount = lines.reduce((sum, line) => sum + line.quantity, 0);
  const subtotalCents = addMinorUnits(...lineTotals);
  const clampedDiscount = Math.min(Math.max(0, discountCents), subtotalCents);
  const totalCents = subtotalCents - clampedDiscount;
  const change = calculateChange(Math.max(0, tenderedCents), totalCents);

  return {
    itemCount,
    subtotalCents,
    discountCents: clampedDiscount,
    totalCents,
    change,
  };
}
