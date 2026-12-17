const DEFAULT_TIMEZONE = "Asia/Manila";
const DEFAULT_LOCALE = "en-PH";

export interface FormatDateOptions {
  timeZone?: string;
  locale?: string;
}

export function formatShopDate(
  date: Date | string,
  options: FormatDateOptions = {},
): string {
  const value = typeof date === "string" ? new Date(date) : date;
  return new Intl.DateTimeFormat(options.locale ?? DEFAULT_LOCALE, {
    timeZone: options.timeZone ?? DEFAULT_TIMEZONE,
    year: "numeric",
    month: "short",
    day: "2-digit",
  }).format(value);
}

export function formatShopDateTime(
  date: Date | string,
  options: FormatDateOptions = {},
): string {
  const value = typeof date === "string" ? new Date(date) : date;
  return new Intl.DateTimeFormat(options.locale ?? DEFAULT_LOCALE, {
    timeZone: options.timeZone ?? DEFAULT_TIMEZONE,
    year: "numeric",
    month: "short",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  }).format(value);
}

export function formatReceiptNumber(date: Date, sequenceNumber: number): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  const sequence = String(sequenceNumber).padStart(4, "0");
  return `LC-${year}${month}${day}-${sequence}`;
}
