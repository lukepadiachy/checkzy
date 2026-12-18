import { describe, expect, it } from "vitest";
import { dayOfMonthRule } from "../domain/payday";
import { tx } from "../domain/testing";
import type { Transaction } from "../domain/transaction";
import type { MerchantNormaliser } from "../ports/merchant-normaliser";
import type { RecurringSummary, RecurringSummarySource } from "../ports/recurring-summary-source";
import { computeCycleSummary, type ComputeCycleSummaryDeps } from "./compute-cycle-summary";

/* Everything here is invented test data. */

const onThe25th = dayOfMonthRule(25);

function fakeRepository(rows: readonly Transaction[]): ComputeCycleSummaryDeps["transactions"] {
  return {
    count: () => Promise.resolve(rows.length),
    listBetween: (from, to) => Promise.resolve(rows.filter((row) => row.date >= from && row.date <= to)),
  };
}

const plainNames: MerchantNormaliser = { merchantName: (description) => description };
const nothingRecurring: RecurringSummarySource = { summarise: () => Promise.resolve(null) };

/** Statements newest first, as the repository returns them; only periodEnd matters here. */
function statementsEnding(...ends: string[]): ComputeCycleSummaryDeps["statements"] {
  return {
    list: () =>
      Promise.resolve(
        ends.map((periodEnd, index) => ({
          id: `statement-${String(index)}`,
          bankId: "capitec",
          periodStart: "2026-09-01",
          periodEnd,
          importedAt: "2026-12-01T08:00:00.000Z",
          accountRef: null,
          fileSha256: null,
          transactionCount: 1,
        })),
      ),
  };
}

function deps(rows: readonly Transaction[], recurring = nothingRecurring, statements = statementsEnding()): ComputeCycleSummaryDeps {
  return { transactions: fakeRepository(rows), merchants: plainNames, recurring, statements, ownTransfers: { find: () => Promise.resolve(new Map()) } };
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

async function ready(rows: readonly Transaction[], today: string, recurring = nothingRecurring, statements = statementsEnding()) {
  const result = await computeCycleSummary(deps(rows, recurring, statements), onThe25th, today);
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
    expect(summary.fees).toEqual({ thisCycle: { cents: 2_750 }, lastThreeCycles: { cents: 2_750 + 2_500 + 3_000 }, byBank: [] });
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
    const found: RecurringSummary = { count: 3, monthlyTotal: { cents: 221_398 }, yearlyTotal: { cents: 2_656_776 }, wentUp: 1, possibleDuplicates: 1, newCount: 1 };
    const none: RecurringSummary = { ...found, count: 0 };
    expect((await ready(ticketExample, "2026-12-16")).recurring).toBeNull();
    expect((await ready(ticketExample, "2026-12-16", { summarise: () => Promise.resolve(none) })).recurring).toBeNull();
    expect((await ready(ticketExample, "2026-12-16", { summarise: () => Promise.resolve(found) })).recurring).toBe(found);
  });

  it("names merchants through the port", async () => {
    const summary = await ready(ticketExample, "2026-12-16");
    expect(summary.merchants.map((m) => m.name)).toEqual(["Sample Landlord", "Sample Grocer"]);
  });

  describe("the old-statement hint (CHE-14)", () => {
    it("the ticket example: payday 25th, today 16 Dec, newest statement ends 30 Nov", async () => {
      const summary = await ready(ticketExample, "2026-12-16", nothingRecurring, statementsEnding("2026-11-30", "2026-10-31"));
      expect(summary.staleAccounts).toEqual([{ accountId: "capitec:", end: "2026-11-30" }]);
    });

    it("no hint when the newest statement ends today or yesterday", async () => {
      expect((await ready(ticketExample, "2026-12-16", nothingRecurring, statementsEnding("2026-12-16"))).staleAccounts).toEqual([]);
      expect((await ready(ticketExample, "2026-12-16", nothingRecurring, statementsEnding("2026-12-15"))).staleAccounts).toEqual([]);
    });

    it("uses the newest statement, not the first listed", async () => {
      const summary = await ready(ticketExample, "2026-12-16", nothingRecurring, statementsEnding("2026-10-31", "2026-12-16"));
      expect(summary.staleAccounts).toEqual([]);
    });

    it("no hint for rows without any statement (developer-tools samples)", async () => {
      expect((await ready(ticketExample, "2026-12-16")).staleAccounts).toEqual([]);
    });

    it("an empty Home has no hint to show", async () => {
      const result = await computeCycleSummary(deps([], nothingRecurring, statementsEnding("2026-11-30")), onThe25th, "2026-12-16");
      expect(result).toEqual({ kind: "empty" });
    });
  });

  describe("two banks (CHE-22)", () => {
    const capitec = { bankId: "capitec", accountRef: "a", importedAt: "2026-12-01T08:00:00.000Z" };
    const fnb = { bankId: "fnb", accountRef: "b", importedAt: "2026-12-02T08:00:00.000Z" };
    const bothBanks: ComputeCycleSummaryDeps["statements"] = {
      list: () =>
        Promise.resolve(
          [fnb, capitec].map((account) => ({
            ...account,
            id: account.bankId,
            periodStart: "2026-09-01",
            periodEnd: "2026-12-15",
            fileSha256: null,
            transactionCount: 1,
          })),
        ),
    };
    const from = (bank: string, row: Transaction): Transaction => ({ ...row, statementId: bank });
    const out = from("capitec", tx("2026-12-01", -200_000, "transfers", "Immediate Payment: Me"));
    const back = from("fnb", tx("2026-12-01", 200_000, "income", "FNB App Payment From Me"));
    const rows = [
      from("capitec", tx("2026-11-25", 1_000_000, "income", "Sample Employer")),
      from("capitec", tx("2026-11-26", -50_000, "groceries", "Sample Grocer")),
      from("capitec", tx("2026-12-01", -750, "bank-fees", "Monthly Account Admin Fee")),
      from("fnb", tx("2026-11-27", -30_000, "groceries", "Sample Grocer")),
      from("fnb", tx("2026-12-01", -11_000, "bank-fees", "#Monthly Account Fee")),
      out,
      back,
    ];
    const ownTransfers = {
      find: () =>
        Promise.resolve(
          new Map([
            [out.id, { otherId: back.id, otherAccountId: "fnb:b" }],
            [back.id, { otherId: out.id, otherAccountId: "capitec:a" }],
          ]),
        ),
    };

    async function home(items: readonly Transaction[]) {
      const result = await computeCycleSummary({ ...deps(items, nothingRecurring, bothBanks), ownTransfers }, onThe25th, "2026-12-16");
      if (result.kind !== "ready") throw new Error("expected a summary");
      return result.summary;
    }

    it("adds both accounts up and leaves out the transfer between them", async () => {
      const summary = await home(rows);
      expect(summary.income.cents).toBe(1_000_000);
      expect(summary.spending.cents).toBe(80_000);
      expect(summary.safeToSpend.left.cents).toBe(920_000);
      expect(summary.merchants).toEqual([{ name: "Sample Grocer", spent: { cents: 80_000 }, payments: 2 }]);
    });

    it("splits the fees by bank, first imported first", async () => {
      const { fees } = await home(rows);
      expect(fees.thisCycle.cents).toBe(11_750);
      expect(fees.byBank).toEqual([
        { bankId: "capitec", thisCycle: { cents: 750 }, lastThreeCycles: { cents: 750 } },
        { bankId: "fnb", thisCycle: { cents: 11_000 }, lastThreeCycles: { cents: 11_000 } },
      ]);
    });

    it("compares with the last cycle only when every account has history before it", async () => {
      const capitecHistory = [
        from("capitec", tx("2026-10-01", -1_000, "groceries", "Sample Grocer")),
        from("capitec", tx("2026-11-01", -10_000, "groceries", "Sample Grocer")),
      ];
      expect((await home([...rows, ...capitecHistory])).breakdown.top[0]?.change).toEqual({ kind: "no-history" });
      const fnbHistory = from("fnb", tx("2026-10-02", -1_000, "groceries", "Sample Grocer"));
      expect((await home([...rows, ...capitecHistory, fnbHistory])).breakdown.top[0]?.change.kind).toBe("up");
    });
  });
});
