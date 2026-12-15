import { describe, expect, it } from "vitest";
import { formatRand } from "./format-rand";

describe("formatRand", () => {
  it.each([
    [124050, "R1 240.50"],
    [-34260, "−R342.60"],
    [750, "R7.50"],
  ])("formats %i cents as %s", (cents, expected) => {
    expect(formatRand(cents)).toBe(expected);
  });
});
