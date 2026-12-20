import { describe, expect, it } from "vitest";
import {
  classifyScheduleUrgency,
  diffBusinessDays,
  formatScheduleDateLabel,
  formatTime12Hour,
  formatTimeRange,
  isWithinReminderWindow,
} from "./format";
import { createScheduleSchema } from "@/features/schedules/schemas";

describe("Schedules formatting, urgency, and validation", () => {
  it("formats 24-hour times into clear 12-hour counter labels", () => {
    expect(formatTime12Hour("00:30")).toBe("12:30 AM");
    expect(formatTime12Hour("09:05")).toBe("9:05 AM");
    expect(formatTime12Hour("12:00")).toBe("12:00 PM");
    expect(formatTime12Hour("15:45")).toBe("3:45 PM");
    expect(formatTimeRange("10:00", "19:00")).toBe("10:00 AM – 7:00 PM");
    expect(formatTimeRange("14:00", null)).toBe("2:00 PM");
    expect(formatTimeRange(null, null)).toBe("All day");
    expect(formatScheduleDateLabel("2026-12-21")).toBe("Dec 21, 2026");
  });

  it("classifies schedule urgency and reminder windows accurately", () => {
    expect(diffBusinessDays("2026-12-21", "2026-12-21")).toBe(0);
    expect(classifyScheduleUrgency("2026-12-20", "2026-12-21")).toMatchObject({
      urgency: "overdue",
      label: "Yesterday",
    });
    expect(classifyScheduleUrgency("2026-12-21", "2026-12-21")).toMatchObject({
      urgency: "today",
      label: "Today",
    });
    expect(classifyScheduleUrgency("2026-12-22", "2026-12-21")).toMatchObject({
      urgency: "tomorrow",
      label: "Tomorrow",
    });

    // 24h reminder surfaces today and tomorrow, but not 3 days out
    expect(isWithinReminderWindow("2026-12-21", "2026-12-21", 24)).toBe(true);
    expect(isWithinReminderWindow("2026-12-22", "2026-12-21", 24)).toBe(true);
    expect(isWithinReminderWindow("2026-12-24", "2026-12-21", 24)).toBe(false);

    // 48h reminder surfaces 2 days ahead
    expect(isWithinReminderWindow("2026-12-23", "2026-12-21", 48)).toBe(true);
    // Overdue events always surface until completed
    expect(isWithinReminderWindow("2026-12-19", "2026-12-21", 0)).toBe(true);
  });

  it("validates schedule payloads including start/end time order", () => {
    expect(
      createScheduleSchema.safeParse({
        title: "BGC Pop-Up Booth",
        eventType: "booth",
        scheduledDate: "2026-12-22",
        startTime: "10:00",
        endTime: "18:00",
        location: "High Street",
        remindBeforeHours: 48,
      }).success,
    ).toBe(true);

    // End time before start time must fail
    expect(
      createScheduleSchema.safeParse({
        title: "Invalid Slot",
        eventType: "delivery",
        scheduledDate: "2026-12-22",
        startTime: "16:00",
        endTime: "14:00",
        remindBeforeHours: 24,
      }).success,
    ).toBe(false);
  });
});
