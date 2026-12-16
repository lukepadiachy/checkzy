import { describe, expect, it } from "vitest";
import { formatCycleRange, formatDateRange, formatDayMonth, formatMonthRange } from "./format-cycle";

describe("formatCycleRange", () => {
  it("shows a cycle with an arrow, without leading zeros", () => {
    expect(formatCycleRange("2026-11-25", "2026-12-24")).toBe("25 Nov → 24 Dec");
    expect(formatCycleRange("2026-12-01", "2026-12-31")).toBe("1 Dec → 31 Dec");
  });

  it.each(["2026-13-01", "25 Nov", ""])("rejects %o", (value) => {
    expect(() => formatDayMonth(value)).toThrow(RangeError);
  });
});

describe("formatDateRange", () => {
  it("shows the year once when both dates share it", () => {
    expect(formatDateRange("2026-09-11", "2026-12-11")).toBe("11 Sep → 11 Dec 2026");
  });

  it("shows both years across a new year", () => {
    expect(formatDateRange("2026-11-01", "2027-01-31")).toBe("1 Nov 2026 → 31 Jan 2027");
  });
});

describe("formatMonthRange", () => {
  it("shows months and the year once within a year", () => {
    expect(formatMonthRange("2026-09-11", "2026-12-11")).toBe("Sep → Dec 2026");
  });

  it("shows both years across a new year", () => {
    expect(formatMonthRange("2025-11-25", "2026-01-24")).toBe("Nov 2025 → Jan 2026");
  });
});
