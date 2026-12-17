import { z } from "zod";
import { dateRangeQuerySchema } from "@/lib/date-range";

export const auditModuleFilterValues = [
  "all",
  "auth",
  "products",
  "inventory",
  "orders",
  "users",
  "roles",
] as const;

export type AuditModuleFilter = (typeof auditModuleFilterValues)[number];

export const auditLogQuerySchema = dateRangeQuerySchema.extend({
  search: z.string().trim().max(120).optional().default(""),
  module: z.enum(auditModuleFilterValues).optional().default("all"),
  page: z.coerce.number().int().min(1).optional().default(1),
  pageSize: z.coerce.number().int().min(5).max(50).optional().default(15),
});

export type AuditLogQuery = z.infer<typeof auditLogQuerySchema>;
