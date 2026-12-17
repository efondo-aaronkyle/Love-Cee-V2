import { beforeEach, describe, expect, it } from "vitest";
import type { ProductItem } from "@/features/inventory/types";
import {
  calculateDiscountCents,
  computeCartSummary,
  createOrderSchema,
} from "@/features/pos/schemas";
import { useCartStore } from "@/features/pos/store/cart-store";

const RED_VELVET: ProductItem = {
  id: 2,
  sku: "LC-CK-002",
  name: "Red Velvet Cookie",
  description: null,
  categoryId: 1,
  categoryName: "Cookies",
  priceCents: 14500,
  stockQuantity: 3,
  lowStockThreshold: 5,
  isActive: true,
  status: "low_stock",
  updatedAt: new Date().toISOString(),
};

const OUT_OF_STOCK: ProductItem = {
  ...RED_VELVET,
  id: 99,
  sku: "LC-CK-099",
  name: "Sold Out Cookie",
  stockQuantity: 0,
  status: "out_of_stock",
};

describe("computeCartSummary & createOrderSchema", () => {
  it("computes integer subtotal, clamped discount, total, and change accurately", () => {
    const summary = computeCartSummary(
      [
        { unitPriceCents: 14500, quantity: 2 }, // 29000
        { unitPriceCents: 19500, quantity: 1 }, // 19500
      ],
      2500, // ₱25 discount
      50000, // ₱500 cash
    );

    expect(summary.itemCount).toBe(3);
    expect(summary.subtotalCents).toBe(48500);
    expect(summary.discountCents).toBe(2500);
    expect(summary.totalCents).toBe(46000);
    expect(summary.change).toEqual({
      isSufficient: true,
      changeMinor: 4000,
      shortfallMinor: 0,
    });
  });

  it("calculates amount and percentage discounts cleanly in integer minor units", () => {
    expect(calculateDiscountCents(38500, "amount", 50)).toBe(5000);
    expect(calculateDiscountCents(38500, "amount", 999)).toBe(38500);
    expect(calculateDiscountCents(38500, "percent", 10)).toBe(3850);
    expect(calculateDiscountCents(38500, "percent", 150)).toBe(38500);
    expect(calculateDiscountCents(38500, "percent", 0)).toBe(0);
  });

  it("rejects card payment method and empty cart items", () => {
    expect(
      createOrderSchema.safeParse({
        idempotencyKey: "valid-key-12345",
        paymentMethod: "card",
        discountCents: 0,
        tenderedCents: 10000,
        items: [{ productId: 1, quantity: 1 }],
      }).success,
    ).toBe(false);

    expect(
      createOrderSchema.safeParse({
        idempotencyKey: "short",
        paymentMethod: "cash",
        discountCents: 0,
        tenderedCents: 10000,
        items: [],
      }).success,
    ).toBe(false);
  });
});

describe("Zustand POS cart store", () => {
  beforeEach(() => {
    useCartStore.getState().clearCart();
  });

  it("adds items, clamps quantity at maxStock, and blocks out-of-stock items", () => {
    const store = useCartStore.getState();

    expect(store.addItem(OUT_OF_STOCK).added).toBe(false);
    expect(store.addItem(RED_VELVET).added).toBe(true);
    expect(store.addItem(RED_VELVET).added).toBe(true);
    expect(store.addItem(RED_VELVET).added).toBe(true);
    // 4th click exceeds maxStock=3
    expect(store.addItem(RED_VELVET).added).toBe(false);

    expect(useCartStore.getState().items[0]?.quantity).toBe(3);
  });

  it("regenerates idempotencyKey when cart mutates and decrements to removal", () => {
    const firstKey = useCartStore.getState().idempotencyKey;
    useCartStore.getState().addItem(RED_VELVET);
    const secondKey = useCartStore.getState().idempotencyKey;

    expect(secondKey).not.toBe(firstKey);

    useCartStore.getState().decrementItem(RED_VELVET.id);
    expect(useCartStore.getState().items).toHaveLength(0);
  });
});
