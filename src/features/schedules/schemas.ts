import { z } from "zod";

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
