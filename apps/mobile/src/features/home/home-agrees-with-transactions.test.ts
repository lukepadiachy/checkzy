import {
  computeCycleSummary,
  cycleFor,
  DEFAULT_PAYDAY_RULE,
  previousCycle,
  spentCents,
  type Transaction,
  type TransactionCursor,
} from "@checkzy/core";
import { describe, expect, it } from "vitest";
import { generateHistory } from "../../app/dev/sample-data";
import { createTestContainer } from "../../app/test-utils";
import { PAGE_SIZE } from "../transactions/queries";

/* A year of synthetic history (app/dev/sample-data.ts). */

const TODAY = new Date(2026, 11, 16, 10);

describe("Home agrees with Transactions", () => {
  it("Home's spending for a cycle equals the sum of that cycle's spending on the Transactions list", async () => {
    const container = await createTestContainer({ seed: false, clock: { now: () => TODAY } });
    await container.transactions.saveAll(generateHistory({ today: TODAY, years: 1 }));

    // Every page the Transactions screen would load, newest first.
    const listed: Transaction[] = [];
    let after: TransactionCursor | null = null;
    do {
      const page = await container.transactions.listNewestFirst({ limit: PAGE_SIZE, after });
      listed.push(...page.items);
      after = page.nextCursor;
    } while (after !== null);

    const current = cycleFor(DEFAULT_PAYDAY_RULE, "2026-12-16");
    for (const cycle of [current, previousCycle(DEFAULT_PAYDAY_RULE, current)]) {
      const home = await computeCycleSummary(container, DEFAULT_PAYDAY_RULE, cycle.end);
      if (home.kind !== "ready") throw new Error("expected a summary");
      const onTransactions = listed.filter((row) => row.date >= cycle.start && row.date <= cycle.end);

      expect(home.summary.spending.cents).toBeGreaterThan(0);
      expect(home.summary.spending.cents).toBe(spentCents(onTransactions));
      expect(home.summary.breakdown.total.cents).toBe(home.summary.spending.cents);
    }
  });
});
