import { createTestStore } from "@checkzy/db/testing";
import { describe, expect, it } from "vitest";
import { formatTiming, runQueryTimings, RUNS_PER_QUERY } from "./query-timings";
import { generateHistory } from "./sample-data";

const today = new Date(2026, 11, 15, 9);

describe("runQueryTimings", () => {
  it("runs each Home and Transactions query several times and reports first and median", async () => {
    const { transactions } = createTestStore();
    await transactions.saveAll(generateHistory({ today, years: 5 }));
    let tick = 0;
    const fakeNow = () => (tick += 2); // every query "takes" 2 ms

    const results = await runQueryTimings(transactions, today, fakeNow);

    expect(results.map((result) => result.name)).toEqual([
      "Transactions: newest 50",
      "Transactions: 50 from 1 year back",
      "Transactions: 50 from 4 years back",
      "Transaction detail: by id",
      "Home: this month summary",
      "Home: last 12 months summary",
      "Home: this month's rows",
      "Count all rows",
    ]);
    expect(results.every((result) => result.firstMs === 2 && result.medianMs === 2)).toBe(true);
    expect(results.find((result) => result.name === "Transactions: 50 from 4 years back")?.rows).toBe(50);
    expect(results.find((result) => result.name === "Count all rows")?.rows).toBeGreaterThan(24_000);
    expect(RUNS_PER_QUERY).toBeGreaterThan(1);
  });

  it("formats a timing for the log", () => {
    expect(formatTiming({ name: "Count all rows", firstMs: 3.14159, medianMs: 1, rows: 25_000 })).toBe(
      "Count all rows: first 3.1 ms, median 1.0 ms (25000 rows)",
    );
  });
});
