import { z } from "zod";

export type StockStatus = "healthy" | "low_stock" | "out_of_stock" | "archived";

export function classifyStockStatus(
  stockQuantity: number,
  lowStockThreshold: number,
  isActive: boolean,
): StockStatus {
  if (!isActive) return "archived";
  if (stockQuantity <= 0) return "out_of_stock";
  if (stockQuantity <= lowStockThreshold) return "low_stock";
  return "healthy";
}

const skuField = z
  .string()
  .trim()
  .min(2, "SKU must be at least 2 characters")
  .max(64, "SKU must be 64 characters or fewer")
  .regex(
    /^[A-Za-z0-9-_]+$/,
    "SKU may only contain letters, numbers, hyphens, and underscores",
  )
  .transform((value) => value.toUpperCase());

export const createProductSchema = z.object({
  sku: skuField,
  name: z
    .string()
    .trim()
    .min(2, "Product name must be at least 2 characters")
    .max(160, "Product name is too long"),
  description: z
    .string()
    .trim()
    .max(255, "Description must be 255 characters or fewer")
    .nullable()
    .optional()
    .transform((value) => (value && value.length > 0 ? value : null)),
  categoryId: z.coerce
    .number()
    .int("Category is required")
    .positive("Select a valid category"),
  priceCents: z
    .number()
    .int("Price must be in integer minor units")
    .min(0, "Price cannot be negative")
    .max(100_000_000, "Price exceeds maximum allowed value"),
  stockQuantity: z
    .number()
    .int("Stock must be a whole number")
    .min(0, "Stock cannot be negative")
    .max(1_000_000, "Stock quantity is too large"),
  lowStockThreshold: z
    .number()
    .int("Threshold must be a whole number")
    .min(0, "Threshold cannot be negative")
    .max(100_000, "Threshold is too large"),
});

export type CreateProductInput = z.infer<typeof createProductSchema>;

export const updateProductSchema = z.object({
  sku: skuField,
  name: z
    .string()
    .trim()
    .min(2, "Product name must be at least 2 characters")
    .max(160, "Product name is too long"),
  description: z
    .string()
    .trim()
    .max(255, "Description must be 255 characters or fewer")
    .nullable()
    .optional()
    .transform((value) => (value && value.length > 0 ? value : null)),
  categoryId: z.coerce
    .number()
    .int("Category is required")
    .positive("Select a valid category"),
  priceCents: z
    .number()
    .int("Price must be in integer minor units")
    .min(0, "Price cannot be negative")
    .max(100_000_000, "Price exceeds maximum allowed value"),
  lowStockThreshold: z
    .number()
    .int("Threshold must be a whole number")
    .min(0, "Threshold cannot be negative")
    .max(100_000, "Threshold is too large"),
  isActive: z.boolean().optional(),
});

export type UpdateProductInput = z.infer<typeof updateProductSchema>;

export const stockAdjustmentModes = ["restock", "deduct", "set"] as const;
export type StockAdjustmentMode = (typeof stockAdjustmentModes)[number];

export const adjustStockSchema = z
  .object({
    mode: z.enum(stockAdjustmentModes),
    quantity: z
      .number()
      .int("Quantity must be a whole number")
      .min(0, "Quantity cannot be negative")
      .max(1_000_000, "Quantity is too large"),
    note: z
      .string()
      .trim()
      .min(3, "Provide a brief reason for this stock change")
      .max(255, "Note must be 255 characters or fewer"),
  })
  .superRefine((data, ctx) => {
    if (
      (data.mode === "restock" || data.mode === "deduct") &&
      data.quantity < 1
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["quantity"],
        message: "Quantity must be at least 1 for restock or deduction",
      });
    }
  });

export type AdjustStockInput = z.infer<typeof adjustStockSchema>;

export const productStatusFilterValues = [
  "all",
  "active",
  "low_stock",
  "out_of_stock",
  "archived",
] as const;
export type ProductStatusFilter = (typeof productStatusFilterValues)[number];

export const productListQuerySchema = z.object({
  search: z.string().trim().max(120).optional().default(""),
  categoryId: z.coerce.number().int().positive().optional(),
  status: z.enum(productStatusFilterValues).optional().default("active"),
});

export type ProductListQuery = z.infer<typeof productListQuerySchema>;

/**
 * Form-level schema accepting major-unit decimal price (e.g., "145.00"),
 * converted to integer centavos at the submit boundary via `toMinorUnits`.
 */
export const productFormSchema = z.object({
  sku: z
    .string()
    .trim()
    .min(2, "SKU must be at least 2 characters")
    .max(64, "SKU is too long")
    .regex(
      /^[A-Za-z0-9-_]+$/,
      "Only letters, numbers, hyphens, and underscores",
    ),
  name: z
    .string()
    .trim()
    .min(2, "Product name is required")
    .max(160, "Product name is too long"),
  description: z.string().trim().max(255, "Max 255 characters"),
  categoryId: z.string().min(1, "Select a category"),
  priceMajor: z
    .string()
    .trim()
    .refine(
      (val) => /^\d+(\.\d{1,2})?$/.test(val) && Number(val) >= 0,
      "Enter a valid non-negative price (up to 2 decimal places)",
    ),
  stockQuantity: z
    .string()
    .trim()
    .refine(
      (val) => /^\d+$/.test(val),
      "Enter a valid whole number for stock",
    ),
  lowStockThreshold: z
    .string()
    .trim()
    .refine(
      (val) => /^\d+$/.test(val),
      "Enter a valid whole number for threshold",
    ),
  isActive: z.boolean(),
});

export type ProductFormValues = z.infer<typeof productFormSchema>;

/**
 * Generates a URL-safe slug from a category name (e.g. "Iced Drinks" -> "iced-drinks").
 */
export function slugifyCategoryName(name: string): string {
  return name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
}

/**
 * Suggests a crisp 2-letter uppercase SKU prefix from a category name
 * (e.g. "Brownies" -> "BR", "Iced Drinks" -> "ID").
 */
export function suggestSkuPrefix(name: string): string {
  const words = name
    .trim()
    .replace(/[^A-Za-z0-9\s]+/g, "")
    .split(/\s+/)
    .filter(Boolean);

  if (words.length === 0) return "";
  if (words.length >= 2) {
    return `${words[0][0]}${words[1][0]}`.toUpperCase();
  }
  return words[0].slice(0, 2).toUpperCase();
}

const skuPrefixField = z
  .string()
  .trim()
  .min(2, "SKU code must be 2–6 letters or numbers")
  .max(6, "SKU code must be 2–6 letters or numbers")
  .regex(/^[A-Za-z0-9]+$/, "SKU code may only use letters and numbers")
  .transform((val) => val.toUpperCase());

export const createCategorySchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Category name must be at least 2 characters")
    .max(80, "Category name must be 80 characters or fewer"),
  skuPrefix: skuPrefixField,
});

export const updateCategorySchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Category name must be at least 2 characters")
    .max(80, "Category name must be 80 characters or fewer")
    .optional(),
  skuPrefix: skuPrefixField.optional(),
  isActive: z.boolean().optional(),
});

export type CreateCategoryInput = z.infer<typeof createCategorySchema>;
export type UpdateCategoryInput = z.infer<typeof updateCategorySchema>;
