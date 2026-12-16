import { describe, expect, it } from "vitest";
import { loadBundledMigrations } from "./migrations";
import { migrate } from "./migrate";
import { createStore } from "./store";
import { firstWordMerchants } from "./testing";
import { createNodeSqliteDriver } from "./testing/node-sqlite-driver";

/* Everything here is invented test data. */

describe("merchant keys for rows saved before migration 0003", () => {
  async function oldDatabase() {
    const driver = createNodeSqliteDriver();
    await migrate(driver, loadBundledMigrations().filter((migration) => migration.tag < "0003"));
    const insert = "INSERT INTO transactions (id, date, description, amount_cents, category_id) VALUES (?, '2026-12-11', ?, -100, 'groceries')";
    await driver.run({ sql: insert, params: ["t1", "KWIKSPAR SAMPLE 0000"] });
    await driver.run({ sql: insert, params: ["t2", "Fee: KWIKSPAR SAMPLE 0000"] });
    return driver;
  }

  it("are worked out when the app opens the database, so search and Apply to all see old rows", async () => {
    const driver = await oldDatabase();
    let filled = -1;
    const store = createStore(() => Promise.resolve(driver), {
      merchants: firstWordMerchants,
      onReady: ({ merchantKeysFilled }) => {
        filled = merchantKeysFilled;
      },
    });

    expect(await store.transactions.countForMerchant("kwikspar")).toBe(1);
    expect(filled).toBe(2);
    const rows = await driver.query({ sql: "SELECT id, merchant_key FROM transactions ORDER BY id", params: [] });
    // A fee part has no merchant: stored as "" so it is not worked out again.
    expect(rows).toEqual([
      { id: "t1", merchant_key: "kwikspar" },
      { id: "t2", merchant_key: "" },
    ]);
  });

  it("are not worked out again on the next open", async () => {
    const driver = await oldDatabase();
    const counts: number[] = [];
    const open = () =>
      createStore(() => Promise.resolve(driver), {
        merchants: firstWordMerchants,
        onReady: ({ merchantKeysFilled }) => counts.push(merchantKeysFilled),
      });
    await open().transactions.count();
    await open().transactions.count();
    expect(counts).toEqual([2, 0]);
  });
});
