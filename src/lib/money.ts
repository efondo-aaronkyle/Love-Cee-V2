const DEFAULT_CURRENCY = "PHP";
const DEFAULT_LOCALE = "en-PH";

/**
 * Converts a major-unit currency amount (e.g., 125.50) to integer minor units (12550).
 */
export function toMinorUnits(majorAmount: number): number {
  if (!Number.isFinite(majorAmount)) {
    throw new RangeError("Amount must be a finite number");
  }
  return Math.round(majorAmount * 100);
}

/**
 * Safely parses a user-entered currency string (e.g. "150.50") into integer centavos.
 * Returns null if the string is not a valid finite non-negative amount.
 */
export function parseMajorToMinorUnits(raw: string): number | null {
  const cleaned = raw.trim().replace(/,/g, "");
  if (!cleaned || !/^\d+(\.\d{0,2})?$/.test(cleaned)) {
    return null;
  }
  const num = Number(cleaned);
  if (!Number.isFinite(num) || num < 0) {
    return null;
  }
  return toMinorUnits(num);
}

/**
 * Converts integer minor units (e.g., 12550) to a major-unit number (125.5).
 * Use strictly for display or external serialization, never for intermediate arithmetic.
 */
export function fromMinorUnits(minorUnits: number): number {
  assertSafeInteger(minorUnits, "minorUnits");
  return minorUnits / 100;
}

export function addMinorUnits(...amounts: number[]): number {
  let sum = 0;
  for (const amount of amounts) {
    assertSafeInteger(amount, "amount");
    sum += amount;
  }
  return sum;
}

export function multiplyMinorUnits(
  unitPriceMinor: number,
  quantity: number,
): number {
  assertSafeInteger(unitPriceMinor, "unitPriceMinor");
  assertSafeInteger(quantity, "quantity");

  if (unitPriceMinor < 0) {
    throw new RangeError("Unit price cannot be negative");
  }
  if (quantity < 0) {
    throw new RangeError("Quantity cannot be negative");
  }

  return unitPriceMinor * quantity;
}

export interface ChangeCalculation {
  isSufficient: boolean;
  changeMinor: number;
  shortfallMinor: number;
}

export function calculateChange(
  tenderedMinor: number,
  totalMinor: number,
): ChangeCalculation {
  assertSafeInteger(tenderedMinor, "tenderedMinor");
  assertSafeInteger(totalMinor, "totalMinor");

  if (tenderedMinor < 0 || totalMinor < 0) {
    throw new RangeError("Tendered and total amounts must be non-negative");
  }

  if (tenderedMinor >= totalMinor) {
    return {
      isSufficient: true,
      changeMinor: tenderedMinor - totalMinor,
      shortfallMinor: 0,
    };
  }

  return {
    isSufficient: false,
    changeMinor: 0,
    shortfallMinor: totalMinor - tenderedMinor,
  };
}

export interface FormatMoneyOptions {
  currency?: string;
  locale?: string;
}

export function formatMoney(
  minorUnits: number,
  options: FormatMoneyOptions = {},
): string {
  assertSafeInteger(minorUnits, "minorUnits");

  const currency = options.currency ?? DEFAULT_CURRENCY;
  const locale = options.locale ?? DEFAULT_LOCALE;

  return new Intl.NumberFormat(locale, {
    style: "currency",
    currency,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(fromMinorUnits(minorUnits));
}

function assertSafeInteger(value: number, label: string): void {
  if (!Number.isSafeInteger(value)) {
    throw new RangeError(`${label} must be a safe integer (minor units)`);
  }
}
