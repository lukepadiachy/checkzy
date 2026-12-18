import { accountIdOf, ALL_TRANSACTIONS, money, type Statement } from "@checkzy/core";
import { describe, expect, it } from "vitest";
import { createTestStore } from "../testing";
import { aTransaction } from "../testing/fixtures";

/* Everything here is invented test data. */

function aStatement(id: string, bankId: string, accountRef: string | null): Statement {
  return { id, bankId, accountRef, periodStart: "2026-11-01", periodEnd: "2026-11-30", importedAt: "2026-12-01T08:00:00.000Z", fileSha256: null, transactionCount: 1 };
}

const CAPITEC = aStatement("s-capitec", "capitec", "a");
const FNB = aStatement("s-fnb", "fnb", null);
const uncategorised = { categoryId: null, categorySource: null };

async function storeWithTwoBanks() {
  const store = createTestStore();
  await store.statements.saveImport(CAPITEC, [
    aTransaction({ id: "c1", statementId: CAPITEC.id, amount: money(-200_000), categoryId: "transfers" }),
    aTransaction({ id: "c2", statementId: CAPITEC.id, ...uncategorised }),
    aTransaction({ id: "c3", statementId: CAPITEC.id }),
  ]);
  await store.statements.saveImport(FNB, [aTransaction({ id: "f1", statementId: FNB.id, amount: money(200_000), categoryId: "income" })]);
  await store.transactions.saveAll([aTransaction({ id: "loose", ...uncategorised })]);
  return store;
}

describe("one account's transactions", () => {
  it("lists and counts only that account, agreeing with core's account id", async () => {
    const { transactions } = await storeWithTwoBanks();
    const idsIn = async (accountId: string) => {
      const page = await transactions.listNewestFirst({ limit: 10, after: null, filter: { ...ALL_TRANSACTIONS, accountId } });
      return page.items.map((row) => row.id).sort();
    };
    expect(await idsIn(accountIdOf(CAPITEC))).toEqual(["c1", "c2", "c3"]);
    expect(await idsIn(accountIdOf(FNB))).toEqual(["f1"]);
    expect(await transactions.countUncategorised(accountIdOf(CAPITEC))).toBe(1);
    expect(await transactions.countUncategorised()).toBe(2);
  });

  it("gives recurring detection the account of each charge", async () => {
    const { chargeHistory } = await storeWithTwoBanks();
    const charges = await chargeHistory.chargesSince("2026-01-01");
    expect(Object.fromEntries(charges.map((charge) => [charge.id, charge.accountId]))).toEqual({ c2: "capitec:a", c3: "capitec:a", loose: null });
  });
});

describe("transfer candidates", () => {
  it("returns only rows that could be a side of a transfer, with their account", async () => {
    const { transferCandidates } = await storeWithTwoBanks();
    const rows = await transferCandidates.candidates();
    expect(rows.map((row) => [row.id, row.accountId, row.amount.cents])).toEqual([
      ["c1", "capitec:a", -200_000],
      ["c2", "capitec:a", -34_260],
      ["f1", "fnb:", 200_000],
    ]);
  });

  it("returns nothing with one account", async () => {
    const store = await storeWithTwoBanks();
    await store.statements.remove(FNB.id);
    expect(await store.transferCandidates.candidates()).toEqual([]);
  });
});
