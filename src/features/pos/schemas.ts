import { z } from "zod";
import {
  addMinorUnits,
  calculateChange,
  multiplyMinorUnits,
  toMinorUnits,
  type ChangeCalculation,
} from "@/lib/money";

export const paymentMethods = ["cash", "gcash"] as const;
export type PaymentMethodOption = (typeof paymentMethods)[number];

/** Includes legacy `"card"` for reading historical orders/receipts cleanly. */
export const recordedPaymentMethods = ["cash", "gcash", "card"] as const;
export type RecordedPaymentMethod = (typeof recordedPaymentMethods)[number];

export const discountModes = ["amount", "percent"] as const;
export type DiscountMode = (typeof discountModes)[number];

export const orderTypes = ["Walk-in", "Online"] as const;
export type OrderTypeOption = (typeof orderTypes)[number];

export const orderItemInputSchema = z.object({
  productId: z.number().int().positive("Invalid product ID"),
  quantity: z
    .number()
    .int("Quantity must be a whole number")
    .min(1, "Quantity must be at least 1")
    .max(10_000, "Quantity exceeds maximum per line"),
});

export const orderBoxFlavorInputSchema = z.object({
  productId: z.number().int().positive("Invalid cookie flavor ID"),
  quantity: z
    .number()
    .int("Flavor quantity must be a whole number")
    .min(1, "Flavor quantity must be at least 1")
    .max(24, "Flavor quantity exceeds box limit"),
});

export const orderBoxInputSchema = z.object({
  cookieBoxId: z.number().int().positive("Invalid cookie box ID"),
  quantity: z
    .number()
    .int("Box quantity must be a whole number")
    .min(1, "Box quantity must be at least 1")
    .max(100, "Box quantity exceeds maximum per line"),
  flavors: z
    .array(orderBoxFlavorInputSchema)
    .min(1, "Select at least one cookie flavor for the box")
    .max(24, "Too many flavors in a single box"),
});

export const createOrderSchema = z
  .object({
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
      .max(100, "Too many items in a single order")
      .optional()
      .default([]),
    boxes: z
      .array(orderBoxInputSchema)
      .max(50, "Too many cookie boxes in a single order")
      .optional()
      .default([]),
  })
  .superRefine((data, ctx) => {
    if (data.items.length === 0 && data.boxes.length === 0) {
      ctx.addIssue({
        code: "custom",
        path: ["items"],
        message: "Add at least one item or cookie box to checkout",
      });
    }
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
 * Converts a user-entered peso amount or percentage (0–100) into clamped integer minor units.
 */
export function calculateDiscountCents(
  subtotalCents: number,
  mode: DiscountMode,
  rawValue: number,
): number {
  if (!Number.isFinite(rawValue) || rawValue <= 0 || subtotalCents <= 0) {
    return 0;
  }

  if (mode === "percent") {
    const clampedPercent = Math.min(100, Math.max(0, rawValue));
    // Convert percentage to integer basis points (0..10_000) to avoid floating-point drift.
    const basisPoints = Math.round(clampedPercent * 100);
    return Math.min(
      Math.round((subtotalCents * basisPoints) / 10_000),
      subtotalCents,
    );
  }

  return Math.min(toMinorUnits(rawValue), subtotalCents);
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
