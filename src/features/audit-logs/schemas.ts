import { z } from "zod";
import { dateRangeQuerySchema } from "@/lib/date-range";

export const auditModuleFilterValues = [
  "all",
  "auth",
  "dashboard",
  "products",
  "inventory",
  "schedules",
  "expenses",
  "orders",
  "reports",
  "users",
  "roles",
  "audit_logs",
] as const;

export type AuditModuleFilter = (typeof auditModuleFilterValues)[number];

export const auditLogQuerySchema = dateRangeQuerySchema.extend({
  search: z.string().trim().max(120).optional().default(""),
  module: z.enum(auditModuleFilterValues).optional().default("all"),
  page: z.coerce.number().int().min(1).optional().default(1),
  pageSize: z.coerce.number().int().min(5).max(50).optional().default(15),
});

export type AuditLogQuery = z.infer<typeof auditLogQuerySchema>;

export const auditablePageValues = [
  "pos",
  "inventory",
  "schedules",
  "expenses",
  "dashboard",
  "reports",
  "users",
  "roles",
  "audit-logs",
] as const;

export type AuditablePage = (typeof auditablePageValues)[number];

export const auditableEntityTypeValues = [
  "product",
  "schedule",
  "expense",
  "user",
  "role",
  "order",
  "audit_log",
] as const;

export type AuditableEntityType = (typeof auditableEntityTypeValues)[number];

/**
 * Strict allowlist for client-reported page/entity views.
 * Never accepts arbitrary summary strings or free-form metadata to prevent log forging.
 */
export const recordViewEventSchema = z.discriminatedUnion("kind", [
  z.object({
    kind: z.literal("page"),
    page: z.enum(auditablePageValues),
  }),
  z.object({
    kind: z.literal("entity"),
    entityType: z.enum(auditableEntityTypeValues),
    entityId: z.number().int().positive(),
  }),
]);

export type RecordViewEventInput = z.infer<typeof recordViewEventSchema>;
