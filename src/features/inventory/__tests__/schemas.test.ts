import { describe, expect, it } from "vitest";
import {
  adjustStockSchema,
  classifyStockStatus,
  createCategorySchema,
  createProductSchema,
  productFormSchema,
  slugifyCategoryName,
  suggestSkuPrefix,
} from "@/features/inventory/schemas";

describe("classifyStockStatus", () => {
  it("classifies healthy, low stock, out of stock, and archived accurately", () => {
    expect(classifyStockStatus(20, 10, true)).toBe("healthy");
    expect(classifyStockStatus(10, 10, true)).toBe("low_stock");
    expect(classifyStockStatus(4, 5, true)).toBe("low_stock");
    expect(classifyStockStatus(0, 5, true)).toBe("out_of_stock");
    expect(classifyStockStatus(50, 5, false)).toBe("archived");
  });
});

describe("createProductSchema", () => {
  it("normalizes SKU to uppercase and accepts valid integer minor units", () => {
    const result = createProductSchema.safeParse({
      sku: "lc-ck-099",
      name: "Pistachio Cookie",
      description: "Roasted pistachio butter filling",
      categoryId: 1,
      priceCents: 16500,
      stockQuantity: 15,
      lowStockThreshold: 5,
    });

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.sku).toBe("LC-CK-099");
    }
  });

  it("rejects float prices and invalid SKU characters", () => {
    const result = createProductSchema.safeParse({
      sku: "BAD SKU!",
      name: "Test",
      categoryId: 1,
      priceCents: 145.5,
      stockQuantity: 10,
      lowStockThreshold: 5,
    });

    expect(result.success).toBe(false);
  });
});

describe("adjustStockSchema", () => {
  it("requires quantity >= 1 for restock/deduct and allows 0 for exact set", () => {
    expect(
      adjustStockSchema.safeParse({
        mode: "restock",
        quantity: 0,
        note: "Morning bake",
      }).success,
    ).toBe(false);

    expect(
      adjustStockSchema.safeParse({
        mode: "set",
        quantity: 0,
        note: "Sold out recount",
      }).success,
    ).toBe(true);

    expect(
      adjustStockSchema.safeParse({
        mode: "restock",
        quantity: 12,
        note: "Afternoon batch",
      }).success,
    ).toBe(true);
  });
});

describe("productFormSchema", () => {
  it("validates major-unit decimal strings up to 2 decimal places", () => {
    expect(
      productFormSchema.safeParse({
        sku: "LC-CK-010",
        name: "Hazelnut Cookie",
        description: "",
        categoryId: "1",
        priceMajor: "155.50",
        stockQuantity: "12",
        lowStockThreshold: "5",
        isActive: true,
      }).success,
    ).toBe(true);

    expect(
      productFormSchema.safeParse({
        sku: "LC-CK-010",
        name: "Hazelnut Cookie",
        description: "",
        categoryId: "1",
        priceMajor: "155.555",
        stockQuantity: "12",
        lowStockThreshold: "5",
        isActive: true,
      }).success,
    ).toBe(false);
  });
});

describe("category schemas and SKU prefix helpers", () => {
  it("generates slugs and 2-letter SKU prefixes cleanly", () => {
    expect(slugifyCategoryName("Iced Drinks")).toBe("iced-drinks");
    expect(slugifyCategoryName("  Brownies & Bars! ")).toBe("brownies-bars");
    expect(suggestSkuPrefix("Brownies")).toBe("BR");
    expect(suggestSkuPrefix("Iced Drinks")).toBe("ID");
    expect(suggestSkuPrefix("")).toBe("");
  });

  it("normalizes category SKU prefix to uppercase and validates bounds", () => {
    const valid = createCategorySchema.safeParse({
      name: "Brownies",
      skuPrefix: "br",
    });
    expect(valid.success).toBe(true);
    if (valid.success) {
      expect(valid.data.skuPrefix).toBe("BR");
    }

    expect(
      createCategorySchema.safeParse({ name: "X", skuPrefix: "BR" }).success,
    ).toBe(false);
    expect(
      createCategorySchema.safeParse({ name: "Drinks", skuPrefix: "D" })
        .success,
    ).toBe(false);
  });
});
