import { describe, expect, it } from "vitest";
import { dayOfMonthRule } from "../domain/payday";
import { tx } from "../domain/testing";
import type { Transaction } from "../domain/transaction";
import type { MerchantNormaliser } from "../ports/merchant-normaliser";
import type { RecurringSummary, RecurringSummarySource } from "../ports/recurring-summary-source";
import type { TransactionRepository } from "../ports/transaction-repository";
import { computeCycleSummary, type ComputeCycleSummaryDeps } from "./compute-cycle-summary";

/* Everything here is invented test data. */

const onThe25th = dayOfMonthRule(25);

function fakeRepository(rows: readonly Transaction[]): TransactionRepository {
  const unused = () => Promise.reject(new Error("not used by ComputeCycleSummary"));
  return {
    count: () => Promise.resolve(rows.length),
    listBetween: (from, to) => Promise.resolve(rows.filter((row) => row.date >= from && row.date <= to)),
    saveAll: unused,
    findExistingIds: unused,
    listNewestFirst: unused,
    findById: unused,
    setCategory: unused,
    summarise: unused,
    deleteAll: unused,
  };
}

const plainNames: MerchantNormaliser = { merchantName: (description) => description };
const nothingRecurring: RecurringSummarySource = { summarise: () => Promise.resolve(null) };

function deps(rows: readonly Transaction[], recurring = nothingRecurring): ComputeCycleSummaryDeps {
  return { transactions: fakeRepository(rows), merchants: plainNames, recurring };
}

const ticketExample = [
  tx("2026-11-25", 1_845_000, "income", "Sample Employer"),
  tx("2026-11-26", -1_000_000, "rent-home", "Sample Landlord"),
  tx("2026-12-10", -716_300, "groceries", "Sample Grocer"),
  tx("2026-12-01", -2_750, "bank-fees", "Monthly Account Admin Fee"),
  tx("2026-11-01", -2_500, "bank-fees", "Monthly Account Admin Fee"),
  tx("2026-10-01", -3_000, "bank-fees", "Monthly Account Admin Fee"),
  tx("2026-09-01", -9_900, "bank-fees", "Too old for the fees card"),
  tx("2026-11-10", -500_000, "groceries", "Sample Grocer"),
];

async function ready(rows: readonly Transaction[], today: string, recurring = nothingRecurring) {
  const result = await computeCycleSummary(deps(rows, recurring), onThe25th, today);
  if (result.kind !== "ready") throw new Error("expected a summary");
  return result.summary;
}

describe("computeCycleSummary", () => {
  it("is empty before the first import", async () => {
    expect(await computeCycleSummary(deps([]), onThe25th, "2026-12-16")).toEqual({ kind: "empty" });
  });

  it("the ticket example: 25 Nov to 24 Dec, 9 days, R1 287 left, R143 a day", async () => {
    const summary = await ready(ticketExample, "2026-12-16");
    expect(summary.cycle).toEqual({ start: "2026-11-25", end: "2026-12-24" });
    expect(summary.daysToPayday).toBe(9);
    expect(summary.income.cents).toBe(1_845_000);
    expect(summary.spending.cents).toBe(1_716_300);
    expect(summary.safeToSpend).toEqual({ left: { cents: 128_700 }, perDay: { cents: 14_300 }, over: { cents: 0 } });
  });

  it("totals fees for this cycle and the last three cycles", async () => {
    const summary = await ready(ticketExample, "2026-12-16");
    expect(summary.fees).toEqual({ thisCycle: { cents: 2_750 }, lastThreeCycles: { cents: 2_750 + 2_500 + 3_000 } });
  });

  it("compares categories with the last cycle", async () => {
    const summary = await ready(ticketExample, "2026-12-16");
    const groceries = summary.breakdown.top.find((item) => item.categoryId === "groceries");
    expect(groceries?.change).toEqual({ kind: "up", percent: 43 });
  });

  it("shows no change badges when the last cycle is only partly imported", async () => {
    // The first statement starts on 1 Nov, part-way through the 25 Oct to 24 Nov cycle.
    const partial = ticketExample.filter((row) => row.date >= "2026-11-01");
    const summary = await ready(partial, "2026-12-16");
    expect(summary.breakdown.top.every((item) => item.change.kind === "no-history")).toBe(true);
  });

  it("rolls over on payday: 25 Dec starts 25 Dec to 24 Jan, with nothing spent yet", async () => {
    const summary = await ready(ticketExample, "2026-12-25");
    expect(summary.cycle).toEqual({ start: "2026-12-25", end: "2027-01-24" });
    expect(summary.daysToPayday).toBe(31);
    expect(summary.spending.cents).toBe(0);
  });

  it("over budget: R0 a day and by how much", async () => {
    const rows = [...ticketExample, tx("2026-12-15", -300_000, "shopping", "Sample Store")];
    const summary = await ready(rows, "2026-12-16");
    expect(summary.safeToSpend.perDay.cents).toBe(0);
    expect(summary.safeToSpend.over.cents).toBe(171_300);
  });

  it("hides the recurring callout until something is found", async () => {
    const found: RecurringSummary = { count: 3, monthlyTotal: { cents: 221_398 }, wentUp: 1, possibleDuplicates: 1, newCount: 1 };
    const none: RecurringSummary = { ...found, count: 0 };
    expect((await ready(ticketExample, "2026-12-16")).recurring).toBeNull();
    expect((await ready(ticketExample, "2026-12-16", { summarise: () => Promise.resolve(none) })).recurring).toBeNull();
    expect((await ready(ticketExample, "2026-12-16", { summarise: () => Promise.resolve(found) })).recurring).toBe(found);
  });

  it("names merchants through the port", async () => {
    const summary = await ready(ticketExample, "2026-12-16");
    expect(summary.merchants.map((m) => m.name)).toEqual(["Sample Landlord", "Sample Grocer"]);
  });
});
