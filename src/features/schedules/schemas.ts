import { z } from "zod";
import { deliveryPaymentMethodValues } from "@/server/db/schema/schedules";

export const scheduleEventTypes = ["delivery", "booth", "prep", "other"] as const;
export type ScheduleEventType = (typeof scheduleEventTypes)[number];

export const scheduleStatuses = ["upcoming", "completed", "cancelled"] as const;
export type ScheduleStatus = (typeof scheduleStatuses)[number];

export const scheduleEventTypeFilterValues = ["all", ...scheduleEventTypes] as const;
export type ScheduleEventTypeFilter =
  (typeof scheduleEventTypeFilterValues)[number];

export const scheduleStatusFilterValues = ["all", ...scheduleStatuses] as const;
export type ScheduleStatusFilter = (typeof scheduleStatusFilterValues)[number];

const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;
const TIME_REGEX = /^([01]\d|2[0-3]):[0-5]\d$/;

function normalizeOptionalString(val: string | null | undefined): string | null {
  if (!val) return null;
  const trimmed = val.trim();
  return trimmed.length > 0 ? trimmed : null;
}

export const scheduleOrderItemDraftSchema = z.object({
  productId: z.number().int().positive(),
  productName: z.string().trim().min(1).max(160),
  unitPriceCents: z.number().int().min(0),
  quantity: z.number().int().positive().max(999),
});

export const scheduleOrderBoxFlavorDraftSchema = z.object({
  productId: z.number().int().positive(),
  productName: z.string().trim().min(1).max(160),
  quantity: z.number().int().positive().max(99),
});

export const scheduleOrderBoxDraftSchema = z.object({
  cookieBoxId: z.number().int().positive(),
  boxName: z.string().trim().min(1).max(120),
  capacity: z.number().int().min(2).max(48),
  quantity: z.number().int().positive().max(99),
  unitPriceCents: z.number().int().min(0),
  flavors: z.array(scheduleOrderBoxFlavorDraftSchema).min(1),
});

export const scheduleOrderPayloadSchema = z
  .object({
    paymentMethod: z.enum(deliveryPaymentMethodValues).default("gcash"),
    discountCents: z.number().int().min(0).max(100_000_000).default(0),
    estimatedTotalCents: z.number().int().min(0).max(100_000_000).default(0),
    items: z.array(scheduleOrderItemDraftSchema).max(50).default([]),
    boxes: z.array(scheduleOrderBoxDraftSchema).max(25).default([]),
  })
  .refine((data) => data.items.length > 0 || data.boxes.length > 0, {
    message: "Add at least one item or cookie box to attach an order",
  });

export const scheduleListQuerySchema = z.object({
  search: z.string().trim().max(120).optional().default(""),
  eventType: z.enum(scheduleEventTypeFilterValues).optional().default("all"),
  status: z.enum(scheduleStatusFilterValues).optional().default("upcoming"),
  date: z
    .string()
    .trim()
    .regex(DATE_REGEX, "Invalid date format (YYYY-MM-DD)")
    .optional(),
});

export type ScheduleListQuery = z.infer<typeof scheduleListQuerySchema>;

const scheduleBaseSchema = z.object({
  title: z
    .string()
    .trim()
    .min(2, "Event title must be at least 2 characters")
    .max(160, "Event title must be 160 characters or fewer"),
  eventType: z.enum(scheduleEventTypes).default("delivery"),
  scheduledDate: z
    .string()
    .trim()
    .regex(DATE_REGEX, "Choose a valid date (YYYY-MM-DD)"),
  startTime: z
    .string()
    .trim()
    .nullable()
    .optional()
    .transform(normalizeOptionalString)
    .refine((val) => val === null || TIME_REGEX.test(val), {
      message: "Enter a valid start time (HH:MM)",
    }),
  endTime: z
    .string()
    .trim()
    .nullable()
    .optional()
    .transform(normalizeOptionalString)
    .refine((val) => val === null || TIME_REGEX.test(val), {
      message: "Enter a valid end time (HH:MM)",
    }),
  location: z
    .string()
    .trim()
    .max(180, "Location must be 180 characters or fewer")
    .nullable()
    .optional()
    .transform(normalizeOptionalString),
  contactName: z
    .string()
    .trim()
    .max(120, "Contact name must be 120 characters or fewer")
    .nullable()
    .optional()
    .transform(normalizeOptionalString),
  notes: z
    .string()
    .trim()
    .max(500, "Notes must be 500 characters or fewer")
    .nullable()
    .optional()
    .transform(normalizeOptionalString),
  remindBeforeHours: z
    .number()
    .int("Reminder time must be a whole number")
    .min(0, "Reminder cannot be negative")
    .max(168, "Reminder cannot exceed 7 days")
    .default(24),
  status: z.enum(scheduleStatuses).optional().default("upcoming"),
  orderPayload: scheduleOrderPayloadSchema.nullable().optional().default(null),
});

function validateTimeRange(
  data: { startTime: string | null; endTime: string | null },
  ctx: z.RefinementCtx,
) {
  if (data.startTime && data.endTime && data.endTime < data.startTime) {
    ctx.addIssue({
      code: "custom",
      path: ["endTime"],
      message: "End time must be after start time",
    });
  }
}

export const createScheduleSchema = scheduleBaseSchema.superRefine(
  validateTimeRange,
);

export const updateScheduleSchema = scheduleBaseSchema.superRefine(
  validateTimeRange,
);

export const updateScheduleStatusSchema = z.object({
  status: z.enum(scheduleStatuses),
});

export type CreateScheduleInput = z.infer<typeof createScheduleSchema>;
export type UpdateScheduleInput = z.infer<typeof updateScheduleSchema>;
export type UpdateScheduleStatusInput = z.infer<
  typeof updateScheduleStatusSchema
>;
