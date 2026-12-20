import type { CookieBoxPricingMode } from "@/features/cookie-boxes/schemas";
import { addMinorUnits, formatMoney, multiplyMinorUnits } from "@/lib/money";

export interface BoxPricingRule {
  pricingMode: CookieBoxPricingMode;
  fixedPriceCents: number;
  discountCents: number;
}

export interface BoxFlavorPricingLine {
  productId: number;
  unitPriceCents: number;
  quantity: number;
}

/**
 * Computes the exact integer minor-unit price for a single cookie box.
 * - `fixed`: flat bundle price regardless of flavor choices.
 * - `sum_minus_discount`: sum of chosen cookie prices minus the box discount (clamped at 0).
 */
export function calculateCookieBoxUnitPriceCents(
  rule: BoxPricingRule,
  flavors: readonly BoxFlavorPricingLine[],
): number {
  if (rule.pricingMode === "fixed") {
    return Math.max(0, rule.fixedPriceCents);
  }

  const rawSum = addMinorUnits(
    ...flavors.map((line) => multiplyMinorUnits(line.unitPriceCents, line.quantity)),
  );
  return Math.max(0, rawSum - Math.max(0, rule.discountCents));
}

/**
 * Computes the sum of loose retail prices for the flavors inside one box.
 */
export function calculateCookieBoxRetailValueCents(
  flavors: readonly BoxFlavorPricingLine[],
): number {
  return addMinorUnits(
    ...flavors.map((line) => multiplyMinorUnits(line.unitPriceCents, line.quantity)),
  );
}

/**
 * Proportionally allocates a cookie box's total revenue across its flavor rows
 * using largest-remainder rounding so `sum(allocated) === boxLineTotalCents` to the exact centavo.
 * Keeps `order_items` revenue totals and analytics reconciled with `orders.subtotal_cents`.
 */
export function allocateBoxLineTotalCents(
  boxLineTotalCents: number,
  flavorLines: readonly { unitPriceCents: number; totalQuantity: number }[],
): number[] {
  if (flavorLines.length === 0) {
    return [];
  }

  if (boxLineTotalCents <= 0) {
    return flavorLines.map(() => 0);
  }

  const weights = flavorLines.map((line) =>
    multiplyMinorUnits(line.unitPriceCents, line.totalQuantity),
  );
  const weightSum = addMinorUnits(...weights);

  // Fallback to quantity weights if all flavors are priced at ₱0.00.
  const effectiveWeights =
    weightSum > 0 ? weights : flavorLines.map((line) => line.totalQuantity);
  const totalWeight = effectiveWeights.reduce((sum, w) => sum + w, 0);

  if (totalWeight <= 0) {
    return flavorLines.map(() => 0);
  }

  const exactShares = effectiveWeights.map((weight, index) => {
    const numerator = boxLineTotalCents * weight;
    const floor = Math.floor(numerator / totalWeight);
    const remainder = numerator % totalWeight;
    return { index, floor, remainder };
  });

  const allocated = exactShares.map((entry) => entry.floor);
  let remaining = boxLineTotalCents - allocated.reduce((sum, v) => sum + v, 0);

  const byRemainderDesc = [...exactShares].sort(
    (a, b) => b.remainder - a.remainder || a.index - b.index,
  );

  for (let i = 0; i < byRemainderDesc.length && remaining > 0; i++) {
    allocated[byRemainderDesc[i].index] += 1;
    remaining -= 1;
  }

  return allocated;
}

export function formatCookieBoxPricingLabel(rule: BoxPricingRule): string {
  if (rule.pricingMode === "fixed") {
    return formatMoney(rule.fixedPriceCents);
  }
  if (rule.discountCents > 0) {
    return `${formatMoney(rule.discountCents)} off total`;
  }
  return "Regular price";
}

export function formatCookieBoxRuleLabel(maxPerFlavor: number | null): string {
  if (maxPerFlavor !== null) {
    return `Up to ${maxPerFlavor} per flavor`;
  }
  return "Any flavor mix";
}
