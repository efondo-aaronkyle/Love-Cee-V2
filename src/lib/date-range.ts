import { z } from "zod";

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

export const dateRangeQuerySchema = z.object({
  from: z
    .string()
    .regex(DATE_PATTERN, "Use YYYY-MM-DD format")
    .optional()
    .or(z.literal("").transform(() => undefined)),
  to: z
    .string()
    .regex(DATE_PATTERN, "Use YYYY-MM-DD format")
    .optional()
    .or(z.literal("").transform(() => undefined)),
});

export interface UtcDateBounds {
  startUtc?: Date;
  endUtcExclusive?: Date;
}

/**
 * Computes the timezone offset in minutes (UTC - local) for a given date & IANA timezone.
 * Used to translate shop business-day YYYY-MM-DD boundaries accurately into MySQL UTC timestamps.
 */
function getTimeZoneOffsetMinutes(date: Date, timeZone: string): number {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  }).formatToParts(date);

  const get = (type: Intl.DateTimeFormatPartTypes) =>
    Number(parts.find((part) => part.type === type)?.value ?? "0");

  const asUtcMs = Date.UTC(
    get("year"),
    get("month") - 1,
    get("day"),
    get("hour") % 24,
    get("minute"),
    get("second"),
  );

  return Math.round((asUtcMs - date.getTime()) / 60_000);
}

/**
 * Converts a local business date ("YYYY-MM-DD") at 00:00:00 in `timeZone` into an exact UTC Date.
 */
export function businessDateStartToUtc(
  dateString: string,
  timeZone: string,
): Date {
  const [year, month, day] = dateString.split("-").map(Number);
  const naiveUtcMs = Date.UTC(year, month - 1, day, 0, 0, 0);
  const offsetMinutes = getTimeZoneOffsetMinutes(new Date(naiveUtcMs), timeZone);
  return new Date(naiveUtcMs - offsetMinutes * 60_000);
}

/**
 * Converts a local business date ("YYYY-MM-DD") into an exclusive UTC upper bound
 * (next day 00:00:00 in `timeZone`).
 */
export function businessDateEndExclusiveToUtc(
  dateString: string,
  timeZone: string,
): Date {
  const [year, month, day] = dateString.split("-").map(Number);
  const nextDayUtc = new Date(Date.UTC(year, month - 1, day + 1, 0, 0, 0));
  const nextDateString = nextDayUtc.toISOString().slice(0, 10);
  return businessDateStartToUtc(nextDateString, timeZone);
}

export function resolveBusinessDateBounds(
  from: string | undefined,
  to: string | undefined,
  timeZone: string,
): UtcDateBounds {
  return {
    startUtc: from ? businessDateStartToUtc(from, timeZone) : undefined,
    endUtcExclusive: to ? businessDateEndExclusiveToUtc(to, timeZone) : undefined,
  };
}

export function formatUtcToShopBusinessDate(
  date: Date,
  timeZone: string,
): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);

  const year = parts.find((p) => p.type === "year")?.value ?? "2026";
  const month = parts.find((p) => p.type === "month")?.value ?? "01";
  const day = parts.find((p) => p.type === "day")?.value ?? "01";
  return `${year}-${month}-${day}`;
}

export function getTodayBusinessDate(timeZone = "Asia/Manila"): string {
  return formatUtcToShopBusinessDate(new Date(), timeZone);
}

export function shiftBusinessDate(dateString: string, deltaDays: number): string {
  const [year, month, day] = dateString.split("-").map(Number);
  const shifted = new Date(Date.UTC(year, month - 1, day + deltaDays));
  return shifted.toISOString().slice(0, 10);
}

/**
 * Escapes CSV values safely (handles quotes, commas, newlines, and spreadsheet formula prefixes).
 */
export function escapeCsvCell(value: string | number | null | undefined): string {
  const raw = value === null || value === undefined ? "" : String(value);
  const safe = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  if (/[",\n\r]/.test(safe)) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

export function toCsvString(
  headers: readonly string[],
  rows: readonly (readonly (string | number | null | undefined)[])[],
): string {
  const headerLine = headers.map(escapeCsvCell).join(",");
  const dataLines = rows.map((row) => row.map(escapeCsvCell).join(","));
  return [headerLine, ...dataLines].join("\r\n");
}
