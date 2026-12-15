import { describe, expect, it } from "vitest";
import { formatCycleRange, formatDayMonth } from "./format-cycle";

describe("formatCycleRange", () => {
  it("shows a cycle with an arrow, without leading zeros", () => {
    expect(formatCycleRange("2026-11-25", "2026-12-24")).toBe("25 Nov → 24 Dec");
    expect(formatCycleRange("2026-12-01", "2026-12-31")).toBe("1 Dec → 31 Dec");
  });

  it.each(["2026-13-01", "25 Nov", ""])("rejects %o", (value) => {
    expect(() => formatDayMonth(value)).toThrow(RangeError);
  });
});
