import { money } from "@checkzy/core";
import { describe, expect, it } from "vitest";
import { parseAmount, parseDate } from "./values";

describe("Capitec amounts", () => {
  it.each([
    ["1 234.56", 123_456],
    ["-1 234.56", -123_456],
    ["R12 345.67", 1_234_567],
    ["-R0.35", -35],
    ["0.01", 1],
    ["-R123 456 789.00", -12_345_678_900],
    ["1 234.56", 123_456],
  ])("reads %s as %i cents", (text, cents) => {
    expect(parseAmount(text)).toEqual(money(cents));
  });

  it.each(["", "12.3", "1,234.56", "abc", "1 23.45", "R", "--1.00"])("rejects %j", (text) => {
    expect(parseAmount(text)).toBeNull();
  });
});

describe("Capitec dates", () => {
  it("reads day/month/year as an ISO date", () => {
    expect(parseDate("25/11/2026")).toBe("2026-11-25");
  });

  it.each(["31/02/2026", "2026-11-25", "1/1/2026", "00/01/2026"])("rejects %s", (text) => {
    expect(parseDate(text)).toBeNull();
  });
});
