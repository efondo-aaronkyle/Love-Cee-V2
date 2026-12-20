import type {
  ScheduleEventType,
  ScheduleStatus,
} from "@/features/schedules/schemas";
import type { ScheduleUrgency } from "@/features/schedules/types";

export const SCHEDULE_EVENT_TYPE_META: Record<
  ScheduleEventType,
  {
    label: string;
    shortLabel: string;
    description: string;
    badgeClass: string;
  }
> = {
  delivery: {
    label: "Delivery",
    shortLabel: "Delivery",
    description: "Order drop-off or pickup",
    badgeClass:
      "border-primary/25 bg-primary/10 text-primary",
  },
  booth: {
    label: "Booth / Pop-Up",
    shortLabel: "Booth",
    description: "Market or pop-up stall",
    badgeClass:
      "border-accent bg-accent/45 text-accent-foreground",
  },
  prep: {
    label: "Bake Prep",
    shortLabel: "Bake Prep",
    description: "Baking & restock day",
    badgeClass:
      "border-status-healthy/25 bg-status-healthy/10 text-status-healthy",
  },
  other: {
    label: "Reminder",
    shortLabel: "Reminder",
    description: "Shop task or pickup",
    badgeClass:
      "border-border bg-secondary text-foreground",
  },
};

export const SCHEDULE_STATUS_LABELS: Record<ScheduleStatus, string> = {
  upcoming: "Upcoming",
  completed: "Completed",
  cancelled: "Cancelled",
};

export const REMIND_BEFORE_OPTIONS: readonly {
  hours: number;
  label: string;
}[] = [
  { hours: 0, label: "On the day" },
  { hours: 24, label: "1 day before" },
  { hours: 48, label: "2 days before" },
  { hours: 72, label: "3 days before" },
  { hours: 168, label: "1 week before" },
];

/**
 * Formats an `HH:mm` 24-hour time string into crisp 12-hour counter format (e.g. `15:00` -> `3:00 PM`).
 */
export function formatTime12Hour(time: string | null): string | null {
  if (!time) return null;
  const match = /^(\d{2}):(\d{2})$/.exec(time);
  if (!match) return time;
  const hour24 = Number(match[1]);
  const minute = match[2];
  const suffix = hour24 >= 12 ? "PM" : "AM";
  const hour12 = hour24 % 12 === 0 ? 12 : hour24 % 12;
  return `${hour12}:${minute} ${suffix}`;
}

export function formatTimeRange(
  startTime: string | null,
  endTime: string | null,
): string {
  const start = formatTime12Hour(startTime);
  const end = formatTime12Hour(endTime);
  if (start && end) return `${start} – ${end}`;
  if (start) return start;
  return "All day";
}

/**
 * Formats a `YYYY-MM-DD` business date into a readable label (e.g. `Dec 21, 2026`).
 */
export function formatScheduleDateLabel(dateStr: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr);
  if (!match) return dateStr;
  const date = new Date(
    Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])),
  );
  return new Intl.DateTimeFormat("en-US", {
    timeZone: "UTC",
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(date);
}

/**
 * Computes exact whole-day difference between two `YYYY-MM-DD` business dates (`target - today`).
 */
export function diffBusinessDays(targetDate: string, todayDate: string): number {
  const parseUtcDay = (value: string) => {
    const [y, m, d] = value.split("-").map(Number);
    return Date.UTC(y, m - 1, d);
  };
  return Math.round(
    (parseUtcDay(targetDate) - parseUtcDay(todayDate)) / 86_400_000,
  );
}

/**
 * Classifies how soon an upcoming schedule is relative to the shop's current business date.
 */
export function classifyScheduleUrgency(
  scheduledDate: string,
  todayDate: string,
): { urgency: ScheduleUrgency; label: string; daysUntil: number } {
  const daysUntil = diffBusinessDays(scheduledDate, todayDate);

  if (daysUntil < 0) {
    const daysAgo = Math.abs(daysUntil);
    return {
      urgency: "overdue",
      label: daysAgo === 1 ? "Yesterday" : `${daysAgo}d overdue`,
      daysUntil,
    };
  }
  if (daysUntil === 0) {
    return { urgency: "today", label: "Today", daysUntil };
  }
  if (daysUntil === 1) {
    return { urgency: "tomorrow", label: "Tomorrow", daysUntil };
  }
  if (daysUntil <= 3) {
    return { urgency: "soon", label: `In ${daysUntil} days`, daysUntil };
  }
  return { urgency: "later", label: `In ${daysUntil} days`, daysUntil };
}

/**
 * Determines whether an upcoming event should appear inside the header Notification Center.
 * Always surfaces overdue + today events, plus future events within `remindBeforeHours` days.
 */
export function isWithinReminderWindow(
  scheduledDate: string,
  todayDate: string,
  remindBeforeHours: number,
): boolean {
  const daysUntil = diffBusinessDays(scheduledDate, todayDate);
  if (daysUntil <= 0) return true;
  const windowDays = Math.max(0, Math.ceil(remindBeforeHours / 24));
  return daysUntil <= windowDays;
}
