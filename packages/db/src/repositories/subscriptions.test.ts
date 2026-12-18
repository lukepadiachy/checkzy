import { describe, expect, it } from "vitest";
import { createNodeSqliteDriver } from "../testing/node-sqlite-driver";
import { createStore } from "../store";
import { aTransaction, createTestStore, firstWordMerchants } from "../testing";

// Everything here is invented test data.

describe("subscription state repository", () => {
  it("is empty until the user makes a choice, then saves and replaces it", async () => {
    const { subscriptionStates } = createTestStore();
    expect(await subscriptionStates.list()).toEqual([]);
    expect(await subscriptionStates.find("virgin active")).toBeNull();

    await subscriptionStates.save({ id: "virgin active", status: "cancelled", reminder: false });
    await subscriptionStates.save({ id: "spotify", status: "active", reminder: true });
    await subscriptionStates.save({ id: "virgin active", status: "active", reminder: true });

    expect(await subscriptionStates.find("virgin active")).toEqual({ id: "virgin active", status: "active", reminder: true });
    expect(await subscriptionStates.list()).toEqual([
      { id: "spotify", status: "active", reminder: true },
      { id: "virgin active", status: "active", reminder: true },
    ]);
  });

  it("survives closing and reopening the database (a restart)", async () => {
    const driver = createNodeSqliteDriver();
    const first = createStore(() => Promise.resolve(driver), { merchants: firstWordMerchants });
    await first.subscriptionStates.save({ id: "showmax", status: "ignored", reminder: false });
    const second = createStore(() => Promise.resolve(driver), { merchants: firstWordMerchants });
    expect(await second.subscriptionStates.find("showmax")).toEqual({ id: "showmax", status: "ignored", reminder: false });
  });

  it("rejects an unknown status at the database", async () => {
    const driver = createNodeSqliteDriver();
    const store = createStore(() => Promise.resolve(driver), { merchants: firstWordMerchants });
    await store.subscriptionStates.list();
    await expect(async () =>
      driver.run({ sql: "INSERT INTO subscription_states (id, status, reminder, updated_at) VALUES ('x', 'paused', 0, 'now')", params: [] }),
    ).rejects.toThrow();
  });

  it("forgets everything on deleteAll", async () => {
    const { subscriptionStates } = createTestStore();
    await subscriptionStates.save({ id: "dstv", status: "cancelled", reminder: true });
    await subscriptionStates.deleteAll();
    expect(await subscriptionStates.list()).toEqual([]);
  });
});

describe("charge history", () => {
  it("returns money-out rows with a merchant from a date on, oldest first, without fees or transfers", async () => {
    const { transactions, chargeHistory } = createTestStore();
    await transactions.saveAll([
      aTransaction({ id: "t1", date: "2026-11-01", description: "VIRGIN ACTIVE DEBIT ORDER", amount: { cents: -68_900 }, categoryId: "medical-health" }),
      aTransaction({ id: "t2", date: "2026-10-01", description: "VIRGIN ACTIVE DEBIT ORDER", amount: { cents: -62_900 }, categoryId: null, categorySource: null }),
      aTransaction({ id: "t3", date: "2026-11-02", description: "SALARY SAMPLE EMPLOYER", amount: { cents: 1_845_000 }, categoryId: "income" }),
      aTransaction({ id: "t4", date: "2026-11-02", description: "FEE MONTHLY", amount: { cents: -750 }, categoryId: "bank-fees" }),
      aTransaction({ id: "t5", date: "2026-11-03", description: "SAMPLE FRIEND PAYMENT", amount: { cents: -50_000 }, categoryId: "transfers" }),
      aTransaction({ id: "t6", date: "2026-11-04", description: "Fee: Card Purchase", amount: { cents: -350 }, categoryId: null, categorySource: null }),
      aTransaction({ id: "t7", date: "2025-01-01", description: "VIRGIN ACTIVE DEBIT ORDER", amount: { cents: -59_900 } }),
    ]);

    const charges = await chargeHistory.chargesSince("2026-01-01");

    expect(charges).toEqual([
      { id: "t2", date: "2026-10-01", description: "VIRGIN ACTIVE DEBIT ORDER", amount: { cents: -62_900 }, categoryId: null, merchantKey: "virgin", accountId: null },
      { id: "t1", date: "2026-11-01", description: "VIRGIN ACTIVE DEBIT ORDER", amount: { cents: -68_900 }, categoryId: "medical-health", merchantKey: "virgin", accountId: null },
    ]);
  });

  it("moves its revision on after every write, and not after a read", async () => {
    const { transactions, chargeHistory, subscriptionStates } = createTestStore();
    const start = await chargeHistory.revision();
    await transactions.listBetween("2026-01-01", "2026-12-31");
    expect(await chargeHistory.revision()).toBe(start);
    await transactions.saveAll([aTransaction({ id: "t1" })]);
    const afterSave = await chargeHistory.revision();
    expect(afterSave).toBeGreaterThan(start);
    await transactions.setCategory("t1", { categoryId: "shopping", source: "user" });
    const afterCategory = await chargeHistory.revision();
    expect(afterCategory).toBeGreaterThan(afterSave);
    await subscriptionStates.save({ id: "x", status: "active", reminder: false });
    expect(await chargeHistory.revision()).toBeGreaterThan(afterCategory);
  });
});
