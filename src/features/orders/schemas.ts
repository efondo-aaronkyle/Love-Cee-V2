import { z } from "zod";
import { dateRangeQuerySchema } from "@/lib/date-range";

export const orderListQuerySchema = dateRangeQuerySchema.extend({
  search: z.string().trim().max(120).optional().default(""),
  status: z.enum(["all", "completed", "voided"]).optional().default("all"),
  paymentMethod: z
    .enum(["all", "cash", "gcash", "card"])
    .optional()
    .default("all"),
  page: z.coerce.number().int().min(1).optional().default(1),
  pageSize: z.coerce.number().int().min(5).max(50).optional().default(15),
});

export type OrderListQuery = z.infer<typeof orderListQuerySchema>;

export const voidOrderSchema = z.object({
  reason: z
    .string()
    .trim()
    .min(3, "Provide a reason for voiding this order")
    .max(255, "Reason must be 255 characters or fewer"),
});

export type VoidOrderInput = z.infer<typeof voidOrderSchema>;

export const reportQuerySchema = dateRangeQuerySchema.extend({
  type: z.enum(["sales", "products", "inventory"]).default("sales"),
});

export type ReportType = z.infer<typeof reportQuerySchema>["type"];
