import { describe, expect, it } from "vitest";
import {
  addMinorUnits,
  calculateChange,
  formatMoney,
  fromMinorUnits,
  multiplyMinorUnits,
  toMinorUnits,
} from "@/lib/money";

describe("money utilities (integer minor units)", () => {
  it("converts major units to minor units without floating-point drift", () => {
    expect(toMinorUnits(125.5)).toBe(12550);
    expect(toMinorUnits(0.1 + 0.2)).toBe(30);
    expect(fromMinorUnits(12550)).toBe(125.5);
  });

  it("computes cart line totals and order sums accurately", () => {
    const redVelvetSubtotal = multiplyMinorUnits(14500, 3);
    const cheesecakeSubtotal = multiplyMinorUnits(19500, 2);
    const orderTotal = addMinorUnits(redVelvetSubtotal, cheesecakeSubtotal);

    expect(redVelvetSubtotal).toBe(43500);
    expect(cheesecakeSubtotal).toBe(39000);
    expect(orderTotal).toBe(82500);
  });

  it("calculates exact change and shortfall", () => {
    expect(calculateChange(100000, 82500)).toEqual({
      isSufficient: true,
      changeMinor: 17500,
      shortfallMinor: 0,
    });

    expect(calculateChange(50000, 82500)).toEqual({
      isSufficient: false,
      changeMinor: 0,
      shortfallMinor: 32500,
    });
  });

  it("rejects unsafe floats and negative inputs", () => {
    expect(() => multiplyMinorUnits(12.5, 2)).toThrow(RangeError);
    expect(() => multiplyMinorUnits(1000, -1)).toThrow(RangeError);
    expect(() => calculateChange(-100, 100)).toThrow(RangeError);
  });

  it("formats currency values cleanly", () => {
    expect(formatMoney(14500)).toContain("145.00");
  });
});
