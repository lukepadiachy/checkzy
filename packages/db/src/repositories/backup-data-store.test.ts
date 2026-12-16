import { describe, expect, it } from "vitest";
import { createTestStore } from "../testing";
import { aTransaction } from "../testing/fixtures";

const statement = {
  id: "s-1",
  bankId: "capitec",
  periodStart: "2026-11-01",
  periodEnd: "2026-11-30",
  importedAt: "2026-12-01T08:00:00.000Z",
  accountRef: "a".repeat(64),
  fileSha256: "f".repeat(64),
  transactionCount: 2,
};

async function filledStore() {
  const store = createTestStore();
  await store.statements.saveImport(statement, [
    aTransaction({ id: "t1", date: "2026-11-02", statementId: "s-1", categoryId: "groceries", categorySource: "user" }),
    aTransaction({ id: "t2", date: "2026-11-03", statementId: "s-1", amount: { cents: 1_845_000 }, categoryId: null, categorySource: null }),
  ]);
  await store.merchantRules.save({ merchantKey: "pos", merchantName: "Pos", categoryId: "groceries" });
  await store.subscriptionStates.save({ id: "sampleflix", status: "ignored", reminder: true });
  await store.settings.set("payday", "day:25");
  return store;
}

describe("backup data store", () => {
  it("exports every user table, cents as integers, without derived columns", async () => {
    const data = await (await filledStore()).backupData.exportData();
    expect(data.categories).toHaveLength(16);
    expect(data.statements).toEqual([statement]);
    expect(data.transactions.map((t) => [t.id, t.amountCents, t.categoryId, t.categorySource])).toEqual([
      ["t1", -34_260, "groceries", "user"],
      ["t2", 1_845_000, null, null],
    ]);
    expect(data.transactions[0]).not.toHaveProperty("merchantKey");
    expect(data.merchantRules).toEqual([{ merchantKey: "pos", merchantName: "Pos", categoryId: "groceries" }]);
    expect(data.subscriptionStates).toEqual([{ id: "sampleflix", status: "ignored", reminder: true }]);
    expect(data.settings).toEqual([{ key: "payday", value: "day:25" }]);
  });

  it("export -> erase -> restore gives the same rows and the same totals", async () => {
    const store = await filledStore();
    const before = await store.backupData.exportData();
    const totalsBefore = await store.transactions.summarise("2026-11-01", "2026-11-30");

    await store.database.eraseAll();
    expect(await store.transactions.count()).toBe(0);
    expect(await store.settings.get("payday")).toBeNull();

    await store.backupData.replaceAll(before);

    expect(await store.backupData.exportData()).toEqual(before);
    expect(await store.transactions.summarise("2026-11-01", "2026-11-30")).toEqual(totalsBefore);
    // The merchant key is recomputed, so rules and search keep working.
    expect(await store.transactions.countForMerchant("pos")).toBe(2);
  });

  it("is all or nothing: a bad row rolls back the whole restore", async () => {
    const store = await filledStore();
    const before = await store.backupData.exportData();
    const [first] = before.transactions;
    if (first === undefined) throw new Error("fixture has no rows");
    const broken = { ...before, settings: [], transactions: [...before.transactions, { ...first, id: "t3", categoryId: "no-such-category" }] };

    await expect(store.backupData.replaceAll(broken)).rejects.toThrow();

    expect(await store.backupData.exportData()).toEqual(before);
  });
});

describe("erasing the database", () => {
  it("starts again on a fresh, migrated database with only the default categories", async () => {
    const store = await filledStore();
    await store.database.eraseAll();
    expect(await store.statements.list()).toEqual([]);
    expect(await store.merchantRules.list()).toEqual([]);
    expect(await store.subscriptionStates.list()).toEqual([]);
    expect(await store.categories.list()).toHaveLength(16);
  });
});
