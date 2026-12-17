import { describe, expect, it } from "vitest";
import {
  businessDateEndExclusiveToUtc,
  businessDateStartToUtc,
  escapeCsvCell,
  formatUtcToShopBusinessDate,
  resolveBusinessDateBounds,
  shiftBusinessDate,
  toCsvString,
} from "@/lib/date-range";

describe("business-day timezone boundary helpers", () => {
  it("converts Asia/Manila (UTC+8) business days into exact UTC intervals", () => {
    const start = businessDateStartToUtc("2026-12-17", "Asia/Manila");
    const endExclusive = businessDateEndExclusiveToUtc(
      "2026-12-17",
      "Asia/Manila",
    );

    expect(start.toISOString()).toBe("2026-12-16T16:00:00.000Z");
    expect(endExclusive.toISOString()).toBe("2026-12-17T16:00:00.000Z");

    // 11:30 PM Manila on Dec 17 is 15:30 UTC on Dec 17 — still Dec 17 in Manila!
    expect(
      formatUtcToShopBusinessDate(
        new Date("2026-12-17T15:30:00.000Z"),
        "Asia/Manila",
      ),
    ).toBe("2026-12-17");

    // 12:30 AM Manila on Dec 18 is 16:30 UTC on Dec 17 — belongs to Dec 18 in Manila!
    expect(
      formatUtcToShopBusinessDate(
        new Date("2026-12-17T16:30:00.000Z"),
        "Asia/Manila",
      ),
    ).toBe("2026-12-18");
  });

  it("shifts dates and handles optional open bounds cleanly", () => {
    expect(shiftBusinessDate("2026-12-17", -6)).toBe("2026-12-11");
    expect(resolveBusinessDateBounds(undefined, undefined, "Asia/Manila")).toEqual(
      {
        startUtc: undefined,
        endUtcExclusive: undefined,
      },
    );
  });
});

describe("CSV serialization & formula-injection safety", () => {
  it("escapes quotes, commas, and leading formula characters", () => {
    expect(escapeCsvCell('Classic, "Warm" Cookie')).toBe(
      '"Classic, ""Warm"" Cookie"',
    );
    expect(escapeCsvCell("=SUM(A1:A5)")).toBe("'=SUM(A1:A5)");
    expect(
      toCsvString(["Name", "Price"], [["Red Velvet", "145.00"]]),
    ).toBe("Name,Price\r\nRed Velvet,145.00");
  });
});
