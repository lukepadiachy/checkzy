import { describe, expect, it } from "vitest";
import { generateHistory, readableSampleTransactions } from "./sample-data";

const today = new Date(2026, 11, 15, 9);

describe("generateHistory", () => {
  const history = generateHistory({ today, years: 5 });

  it("produces about 25 000 rows for five years", () => {
    expect(history.length).toBeGreaterThan(24_000);
    expect(history.length).toBeLessThan(26_500);
  });

  it("is the same every time for the same seed", () => {
    expect(generateHistory({ today, years: 1, seed: 7 })).toEqual(generateHistory({ today, years: 1, seed: 7 }));
  });

  it("spans five years up to today, in date order, with unique ids", () => {
    const dates = history.map((transaction) => transaction.date);
    expect(dates[0]).toBe("2021-12-15");
    expect(dates.at(-1)).toBe("2026-12-15");
    expect([...dates].sort()).toEqual(dates);
    expect(new Set(history.map((transaction) => transaction.id)).size).toBe(history.length);
  });

  it("uses integer cents only", () => {
    expect(history.every((transaction) => Number.isSafeInteger(transaction.amount.cents))).toBe(true);
  });

  it("is obviously fake: every description says SAMPLE", () => {
    expect(history.every((transaction) => transaction.description.includes("SAMPLE"))).toBe(true);
  });
});

describe("readableSampleTransactions", () => {
  it("gives nine fake rows over the last three days", () => {
    const rows = readableSampleTransactions(today);

    expect(rows).toHaveLength(9);
    expect(new Set(rows.map((row) => row.date))).toEqual(new Set(["2026-12-15", "2026-12-14", "2026-12-13"]));
    expect(rows.every((row) => /sample/i.test(row.description))).toBe(true);
  });
});
