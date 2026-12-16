import { describe, expect, it } from "vitest";
import { formatRand, formatWholeRand } from "./format-rand";

// formatRand takes integer cents (Money in core is cents), so R1 240.50 is 124050.
describe("formatRand", () => {
  it.each([
    { rands: 1240.5, cents: 124050, expected: "R1 240.50" },
    { rands: -342.6, cents: -34260, expected: "−R342.60" },
    { rands: 7.5, cents: 750, expected: "R7.50" },
  ])("formats $rands rand ($cents cents) as $expected", ({ cents, expected }) => {
    expect(formatRand(cents)).toBe(expected);
  });

  it("uses U+2212 MINUS SIGN for negatives, not a hyphen", () => {
    expect(formatRand(-34260).codePointAt(0)).toBe(0x2212);
  });

  it("rejects fractional cents instead of rounding silently", () => {
    expect(() => formatRand(1240.5)).toThrow(RangeError);
  });
});

describe("formatWholeRand", () => {
  it.each([
    { cents: 520_000, expected: "R5 200" },
    { cents: 221_398, expected: "R2 214" },
    { cents: 14_300, expected: "R143" },
    { cents: 98_050, expected: "R981" },
    { cents: 0, expected: "R0" },
    { cents: 40, expected: "R0" },
    { cents: -120_050, expected: "−R1 201" },
  ])("formats $cents cents as $expected", ({ cents, expected }) => {
    expect(formatWholeRand(cents)).toBe(expected);
  });
});
