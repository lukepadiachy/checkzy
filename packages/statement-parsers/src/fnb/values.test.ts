import { money } from "@checkzy/core";
import { describe, expect, it } from "vitest";
import { parseAmount, parsePeriod, parseRowDate } from "./values";

describe("FNB amounts", () => {
  it.each([
    ["1,234.56", -123_456],
    ["1,234.56Cr", 123_456],
    ["12,345,678.90 Cr", 1_234_567_890],
    ["114.40 Dr", -11_440],
    ["0.00", 0],
  ])("reads %s as %i cents", (text, cents) => {
    expect(parseAmount(text)).toEqual(money(cents));
  });

  it.each(["", "20", "400000*1000", "1,23.45", "0.00%", "Cr"])("rejects %j", (text) => {
    expect(parseAmount(text)).toBeNull();
  });
});

describe("FNB dates", () => {
  const overNewYear = { start: "2026-12-15", end: "2027-01-14" };

  it("reads the statement period", () => {
    expect(parsePeriod("15 December 2026 to 14 January 2027")).toEqual(overNewYear);
  });

  it.each(["31 February 2026 to 1 March 2026", "1 March 2026 to 1 February 2026", "March 2026"])("rejects the period %j", (text) => {
    expect(parsePeriod(text)).toBeNull();
  });

  it.each([
    ["31 Dec", "2026-12-31"],
    ["02 Jan", "2027-01-02"],
    ["15 Jan", null],
    ["14 Dec", null],
    ["31 Foo", null],
  ])("gives %s the year inside a period that crosses New Year: %s", (text, date) => {
    expect(parseRowDate(text, overNewYear)).toBe(date);
  });
});
