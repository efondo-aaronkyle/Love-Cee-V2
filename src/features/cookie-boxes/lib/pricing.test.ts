import { describe, expect, it } from "vitest";
import {
  allocateBoxLineTotalCents,
  calculateCookieBoxUnitPriceCents,
  formatCookieBoxPricingLabel,
  formatCookieBoxRuleLabel,
} from "./pricing";
import { createOrderSchema } from "@/features/pos/schemas";
import { computeReservedStockByProductId } from "@/features/pos/store/cart-store";

describe("Cookie Box pricing & allocation", () => {
  it("prices Love Cee single-flavor Box of 6 accurately with ₱10 box discount", () => {
    const singleFlavorRule = {
      pricingMode: "sum_minus_discount" as const,
      fixedPriceCents: 0,
      discountCents: 1000, // ₱10.00 off
    };

    // The Classic: 6 × ₱65 = ₱390 → ₱380
    expect(
      calculateCookieBoxUnitPriceCents(singleFlavorRule, [
        { productId: 1, unitPriceCents: 6500, quantity: 6 },
      ]),
    ).toBe(38000);

    // Red Delight: 6 × ₱80 = ₱480 → ₱470
    expect(
      calculateCookieBoxUnitPriceCents(singleFlavorRule, [
        { productId: 2, unitPriceCents: 8000, quantity: 6 },
      ]),
    ).toBe(47000);

    // White Chocolate Dream: 6 × ₱75 = ₱450 → ₱440
    expect(
      calculateCookieBoxUnitPriceCents(singleFlavorRule, [
        { productId: 3, unitPriceCents: 7500, quantity: 6 },
      ]),
    ).toBe(44000);

    // Biscoff Kiss: 6 × ₱85 = ₱510 → ₱500
    expect(
      calculateCookieBoxUnitPriceCents(singleFlavorRule, [
        { productId: 4, unitPriceCents: 8500, quantity: 6 },
      ]),
    ).toBe(50000);
  });

  it("prices custom flavor mixes (e.g. 1 S'mores + 3 Classic + 2 Red Velvet) with sum_minus_discount", () => {
    const rule = {
      pricingMode: "sum_minus_discount" as const,
      fixedPriceCents: 0,
      discountCents: 1000,
    };

    // 1×140 + 3×120 + 2×145 = 140 + 360 + 290 = 790 − 10 = 780
    expect(
      calculateCookieBoxUnitPriceCents(rule, [
        { productId: 3, unitPriceCents: 14000, quantity: 1 },
        { productId: 1, unitPriceCents: 12000, quantity: 3 },
        { productId: 2, unitPriceCents: 14500, quantity: 2 },
      ]),
    ).toBe(78000);
  });

  it("prices Mixed Flavors Box of 6 at flat ₱460 regardless of flavor choices", () => {
    const fixedRule = {
      pricingMode: "fixed" as const,
      fixedPriceCents: 46000,
      discountCents: 0,
    };

    expect(
      calculateCookieBoxUnitPriceCents(fixedRule, [
        { productId: 1, unitPriceCents: 6500, quantity: 2 },
        { productId: 2, unitPriceCents: 8000, quantity: 2 },
        { productId: 4, unitPriceCents: 8500, quantity: 2 },
      ]),
    ).toBe(46000);
  });

  it("allocates box revenue across flavor lines with exact centavo reconciliation", () => {
    const boxLineTotal = 46000;
    const allocated = allocateBoxLineTotalCents(boxLineTotal, [
      { unitPriceCents: 12000, totalQuantity: 2 },
      { unitPriceCents: 14500, totalQuantity: 2 },
      { unitPriceCents: 14000, totalQuantity: 2 },
    ]);

    expect(allocated).toHaveLength(3);
    expect(allocated.reduce((sum, v) => sum + v, 0)).toBe(boxLineTotal);
    expect(allocated.every((v) => Number.isInteger(v) && v > 0)).toBe(true);
  });

  it("computes shared stock reservations across loose items and multiple boxes", () => {
    const items = [
      {
        productId: 1,
        sku: "LC-CK-001",
        name: "Classic Cookie",
        categoryName: "Cookies",
        unitPriceCents: 12000,
        quantity: 2,
        maxStock: 10,
      },
    ];
    const boxes = [
      {
        cartBoxId: "box-1",
        cookieBoxId: 1,
        boxName: "Box of 6 — Mixed Flavors",
        capacity: 6,
        pricingMode: "fixed" as const,
        fixedPriceCents: 46000,
        discountCents: 0,
        maxPerFlavor: 2,
        unitPriceCents: 46000,
        quantity: 2,
        flavors: [
          {
            productId: 1,
            sku: "LC-CK-001",
            name: "Classic Cookie",
            unitPriceCents: 12000,
            quantity: 2,
          },
          {
            productId: 2,
            sku: "LC-CK-002",
            name: "Red Velvet Cookie",
            unitPriceCents: 14500,
            quantity: 2,
          },
          {
            productId: 3,
            sku: "LC-CK-003",
            name: "S'mores Cookie",
            unitPriceCents: 14000,
            quantity: 2,
          },
        ],
      },
    ];

    const total = computeReservedStockByProductId(items, boxes);
    expect(total.get(1)).toBe(6); // 2 loose + 2×2 boxed
    expect(total.get(2)).toBe(4);
    expect(total.get(3)).toBe(4);

    // Excluding box-1 while editing should only count loose items
    const excludingEdited = computeReservedStockByProductId(
      items,
      boxes,
      "box-1",
    );
    expect(excludingEdited.get(1)).toBe(2);
    expect(excludingEdited.get(2)).toBeUndefined();
  });

  it("allows box-only checkout payloads and formats plain-English box labels", () => {
    expect(
      createOrderSchema.safeParse({
        idempotencyKey: "12345678-1234-1234-1234-123456789012",
        paymentMethod: "cash",
        tenderedCents: 50000,
        boxes: [
          {
            cookieBoxId: 1,
            quantity: 1,
            flavors: [
              { productId: 1, quantity: 2 },
              { productId: 2, quantity: 2 },
              { productId: 3, quantity: 2 },
            ],
          },
        ],
      }).success,
    ).toBe(true);

    expect(
      formatCookieBoxPricingLabel({
        pricingMode: "fixed",
        fixedPriceCents: 46000,
        discountCents: 0,
      }),
    ).toBe("₱460.00");
    expect(
      formatCookieBoxPricingLabel({
        pricingMode: "sum_minus_discount",
        fixedPriceCents: 0,
        discountCents: 1000,
      }),
    ).toBe("₱10.00 off total");
    expect(formatCookieBoxRuleLabel(2)).toBe("Up to 2 per flavor");
    expect(formatCookieBoxRuleLabel(null)).toBe("Any flavor mix");
  });
});
