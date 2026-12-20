import { z } from "zod";

export const cookieBoxPricingModes = ["fixed", "sum_minus_discount"] as const;
export type CookieBoxPricingMode = (typeof cookieBoxPricingModes)[number];

export const cookieBoxStatusFilterValues = ["active", "archived", "all"] as const;
export type CookieBoxStatusFilter = (typeof cookieBoxStatusFilterValues)[number];

export const cookieBoxListQuerySchema = z.object({
  search: z.string().trim().max(100).optional().default(""),
  status: z.enum(cookieBoxStatusFilterValues).optional().default("active"),
});

export type CookieBoxListQuery = z.infer<typeof cookieBoxListQuerySchema>;
