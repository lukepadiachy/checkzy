import { describe, expect, it } from "vitest";
import { msUntilNextMidnight } from "./today";

describe("msUntilNextMidnight", () => {
  it("is just over an hour at 23:00", () => {
    expect(msUntilNextMidnight(new Date(2026, 11, 24, 23, 0, 0))).toBe(60 * 60 * 1000 + 1000);
  });

  it("is a full day (plus the margin) at midnight", () => {
    expect(msUntilNextMidnight(new Date(2026, 11, 25, 0, 0, 0))).toBe(24 * 60 * 60 * 1000 + 1000);
  });
});
