import type { Statement } from "@checkzy/core";
import { describe, expect, it } from "vitest";
import { createTestStore } from "../testing";
import { aTransaction } from "../testing/fixtures";

const ACCOUNT = "a".repeat(64);

function statement(id: string, periodStart: string, periodEnd: string, accountRef: string | null = ACCOUNT): Statement {
  return { id, bankId: "capitec", periodStart, periodEnd, importedAt: `${periodEnd}T08:00:00.000Z`, accountRef, fileSha256: id, transactionCount: 0 };
}

const sepOct = statement("s-sep-oct", "2026-09-01", "2026-10-31");
const octNov = statement("s-oct-nov", "2026-10-01", "2026-11-30");

// CHE-6 coalesce: an October row seen in both files keeps the first statement's id.
async function overlappingImports() {
  const store = createTestStore();
  await store.statements.saveImport(sepOct, [
    aTransaction({ id: "sep", date: "2026-09-10", statementId: sepOct.id }),
    aTransaction({ id: "oct", date: "2026-10-10", statementId: sepOct.id }),
  ]);
  await store.statements.saveImport(octNov, [
    aTransaction({ id: "oct", date: "2026-10-10", statementId: octNov.id }),
    aTransaction({ id: "nov", date: "2026-11-10", statementId: octNov.id }),
  ]);
  return store;
}

describe("deleting an imported statement", () => {
  it("keeps rows another statement of the same account also covers, and moves them to it", async () => {
    const store = await overlappingImports();
    expect((await store.transactions.findById("oct"))?.statementId).toBe(sepOct.id);

    await expect(store.statements.remove(sepOct.id)).resolves.toEqual({ deletedTransactions: 1, keptTransactions: 1 });

    expect(await store.transactions.findById("sep")).toBeNull();
    expect((await store.transactions.findById("oct"))?.statementId).toBe(octNov.id);
    expect(await store.transactions.findById("nov")).not.toBeNull();
    expect((await store.statements.list()).map((s) => s.id)).toEqual([octNov.id]);
  });

  it("then deleting the other statement removes the rest", async () => {
    const store = await overlappingImports();
    await store.statements.remove(sepOct.id);
    await expect(store.statements.remove(octNov.id)).resolves.toEqual({ deletedTransactions: 2, keptTransactions: 0 });
    expect(await store.transactions.count()).toBe(0);
  });

  it("deleting the later statement keeps the shared rows with the earlier one", async () => {
    const store = await overlappingImports();
    await expect(store.statements.remove(octNov.id)).resolves.toEqual({ deletedTransactions: 1, keptTransactions: 0 });
    expect((await store.transactions.findById("oct"))?.statementId).toBe(sepOct.id);
    expect(await store.transactions.findById("nov")).toBeNull();
  });

  it("does not keep rows for a different account with an overlapping period", async () => {
    const store = createTestStore();
    const other = statement("s-other", "2026-09-01", "2026-11-30", "b".repeat(64));
    await store.statements.saveImport(sepOct, [aTransaction({ id: "oct", date: "2026-10-10", statementId: sepOct.id })]);
    await store.statements.save(other);
    await expect(store.statements.remove(sepOct.id)).resolves.toEqual({ deletedTransactions: 1, keptTransactions: 0 });
    expect(await store.transactions.count()).toBe(0);
  });

  it("leaves merchant rules, subscription choices and rows of no statement alone", async () => {
    const store = await overlappingImports();
    await store.transactions.saveAll([aTransaction({ id: "manual", date: "2026-09-10", statementId: null })]);
    await store.merchantRules.save({ merchantKey: "sample grocer", merchantName: "Sample Grocer", categoryId: "groceries" });
    await store.subscriptionStates.save({ id: "sampleflix", status: "cancelled", reminder: false });

    await store.statements.remove(sepOct.id);

    expect(await store.transactions.findById("manual")).not.toBeNull();
    expect(await store.merchantRules.list()).toHaveLength(1);
    expect(await store.subscriptionStates.list()).toEqual([{ id: "sampleflix", status: "cancelled", reminder: false }]);
  });

  it("an unknown id deletes nothing", async () => {
    const store = await overlappingImports();
    await expect(store.statements.remove("nope")).resolves.toEqual({ deletedTransactions: 0, keptTransactions: 0 });
    expect(await store.transactions.count()).toBe(3);
  });
});
