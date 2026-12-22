import { describe, expect, it } from "vitest";
import { computeDeliveryOrderTotalCents } from "../components/delivery-order-section";
import { createScheduleSchema, scheduleOrderPayloadSchema } from "../schemas";

describe("delivery schedule order payload", () => {
  it("accepts delivery schedules with attached loose items and cookie boxes", () => {
    const parsed = createScheduleSchema.safeParse({
      title: "2 Boxes of Mixed",
      eventType: "delivery",
      scheduledDate: "2026-12-25",
      contactName: "John Doe",
      location: "Bagumbayan",
      remindBeforeHours: 24,
      orderPayload: {
        paymentMethod: "gcash",
        discountCents: 2000,
        estimatedTotalCents: 90000,
        items: [],
        boxes: [
          {
            cookieBoxId: 1,
            boxName: "Box of 6 — Mixed Flavors",
            capacity: 6,
            quantity: 2,
            unitPriceCents: 46000,
            flavors: [
              { productId: 1, productName: "Classic Cookie", quantity: 2 },
              { productId: 2, productName: "Red Velvet Cookie", quantity: 2 },
              { productId: 3, productName: "S'mores Cookie", quantity: 2 },
            ],
          },
        ],
      },
    });
    expect(parsed.success).toBe(true);
  });

  it("rejects empty order payload when non-null", () => {
    const empty = scheduleOrderPayloadSchema.safeParse({
      paymentMethod: "cash",
      discountCents: 0,
      estimatedTotalCents: 0,
      items: [],
      boxes: [],
    });
    expect(empty.success).toBe(false);
  });

  it("computes integer subtotal and total accurately with discount clamping", () => {
    const result = computeDeliveryOrderTotalCents(
      [
        {
          productId: 1,
          productName: "Classic Cookie",
          unitPriceCents: 13000,
          quantity: 3,
        },
      ],
      [
        {
          cookieBoxId: 1,
          boxName: "Box of 6 — Mixed Flavors",
          capacity: 6,
          quantity: 2,
          unitPriceCents: 46000,
          flavors: [{ productId: 1, productName: "Classic Cookie", quantity: 6 }],
        },
      ],
      5000,
    );
    expect(result).toEqual({
      subtotalCents: 131000,
      totalCents: 126000,
    });
  });
});
