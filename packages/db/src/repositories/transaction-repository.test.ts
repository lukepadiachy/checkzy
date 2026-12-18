import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { money, type Categorisation, type Transaction } from "@checkzy/core";
import { afterEach, describe, expect, it } from "vitest";
import { createStore } from "../store";
import { aTransaction } from "../testing/fixtures";
import { createTestStore, firstWordMerchants } from "../testing";
import { createNodeSqliteDriver } from "../testing/node-sqlite-driver";

const byUser = (categoryId: string): Categorisation => ({ categoryId, source: "user" });

describe("transaction repository", () => {
  it("round-trips every field, with money as exact integer cents", async () => {
    const { transactions } = createTestStore();
    const saved = aTransaction({ id: "t1", amount: money(-1), balance: null, categoryId: null, categorySource: null });

    await transactions.saveAll([saved]);

    expect(await transactions.findById("t1")).toEqual(saved);
  });

  it("returns null for an unknown id", async () => {
    expect(await createTestStore().transactions.findById("nope")).toBeNull();
  });

  it("replaces a row saved again with the same id", async () => {
    const { transactions } = createTestStore();
    await transactions.saveAll([aTransaction({ id: "t1", description: "OLD" })]);

    await transactions.saveAll([aTransaction({ id: "t1", description: "NEW" })]);

    expect((await transactions.findById("t1"))?.description).toBe("NEW");
    expect(await transactions.count()).toBe(1);
  });

  it("never overwrites a category the user chose when the same row is saved again", async () => {
    const { transactions } = createTestStore();
    await transactions.saveAll([aTransaction({ id: "t1", categoryId: null })]);
    await transactions.setCategory("t1", byUser("takeaways"));

    // A re-import categorises the same row as groceries.
    await transactions.saveAll([aTransaction({ id: "t1", categoryId: "groceries" })]);

    expect(await transactions.findById("t1")).toMatchObject({ categoryId: "takeaways", categorySource: "user" });
  });

  it("a re-import that finds no category keeps the existing one", async () => {
    const { transactions } = createTestStore();
    await transactions.saveAll([aTransaction({ id: "t1", categoryId: "groceries" })]);

    await transactions.saveAll([aTransaction({ id: "t1", categoryId: null })]);

    expect((await transactions.findById("t1"))?.categoryId).toBe("groceries");
  });

  it("a re-import fills in a category the row did not have yet", async () => {
    const { transactions } = createTestStore();
    await transactions.saveAll([aTransaction({ id: "t1", categoryId: null })]);

    await transactions.saveAll([aTransaction({ id: "t1", categoryId: "groceries" })]);

    expect((await transactions.findById("t1"))?.categoryId).toBe("groceries");
  });

  it("finds which ids are already stored, across more ids than one lookup holds", async () => {
    const { transactions } = createTestStore();
    await transactions.saveAll([aTransaction({ id: "t1" }), aTransaction({ id: "t700" })]);
    const ids = Array.from({ length: 1200 }, (_, index) => `t${index}`);

    const found = await transactions.findExistingIds(ids);

    expect([...found].sort()).toEqual(["t1", "t700"]);
    expect(await transactions.findExistingIds([])).toEqual(new Set());
  });

  it("lists only the rows that need a category", async () => {
    const { transactions } = createTestStore();
    await transactions.saveAll([
      aTransaction({ id: "a", date: "2026-11-01", categoryId: null }),
      aTransaction({ id: "b", date: "2026-11-02", categoryId: "groceries" }),
      aTransaction({ id: "c", date: "2026-11-03", categoryId: null }),
    ]);

    const page = await transactions.listNewestFirst({ limit: 1, after: null, filter: { category: { kind: "needs-category" }, search: { kind: "none" } } });
    const next = await transactions.listNewestFirst({ limit: 1, after: page.nextCursor, filter: { category: { kind: "needs-category" }, search: { kind: "none" } } });

    expect(page.items.map((t) => t.id)).toEqual(["c"]);
    expect(next.items.map((t) => t.id)).toEqual(["a"]);
    expect(next.nextCursor).toBeNull();
  });

  it("saves nothing if any row in the batch is invalid", async () => {
    const { transactions } = createTestStore();
    const rows = Array.from({ length: 450 }, (_, index) => aTransaction({ id: `t${index}` }));
    rows[449] = aTransaction({ id: "bad", categoryId: "not-a-category" });

    await expect(transactions.saveAll(rows)).rejects.toThrow(/FOREIGN KEY/);
    expect(await transactions.count()).toBe(0);
  });

  it("lists a date range inclusively, oldest first", async () => {
    const { transactions } = createTestStore();
    await transactions.saveAll([
      aTransaction({ id: "a", date: "2026-10-31" }),
      aTransaction({ id: "b", date: "2026-11-25" }),
      aTransaction({ id: "c", date: "2026-11-01" }),
      aTransaction({ id: "d", date: "2026-11-30" }),
      aTransaction({ id: "e", date: "2026-12-01" }),
    ]);

    const listed = await transactions.listBetween("2026-11-01", "2026-11-30");

    expect(listed.map((transaction) => transaction.id)).toEqual(["c", "b", "d"]);
  });

  it("pages through the whole history newest first, without gaps or repeats on shared dates", async () => {
    const { transactions } = createTestStore();
    const all: Transaction[] = [];
    for (let day = 1; day <= 9; day += 1) {
      for (let n = 0; n < 3; n += 1) all.push(aTransaction({ id: `d${day}-${n}`, date: `2026-11-0${day}` }));
    }
    await transactions.saveAll(all);

    const seen: string[] = [];
    let page = await transactions.listNewestFirst({ limit: 4, after: null });
    seen.push(...page.items.map((transaction) => transaction.id));
    while (page.nextCursor !== null) {
      page = await transactions.listNewestFirst({ limit: 4, after: page.nextCursor });
      seen.push(...page.items.map((transaction) => transaction.id));
    }

    const expected = [...all].sort((a, b) => (b.date + b.id).localeCompare(a.date + a.id)).map((t) => t.id);
    expect(seen).toEqual(expected);
  });

  it("reports no next page when the last page is exactly full", async () => {
    const { transactions } = createTestStore();
    await transactions.saveAll([aTransaction({ id: "a" }), aTransaction({ id: "b" })]);

    const page = await transactions.listNewestFirst({ limit: 2, after: null });

    expect(page.items).toHaveLength(2);
    expect(page.nextCursor).toBeNull();
  });

  it("rejects a page size that is not a positive integer", async () => {
    await expect(createTestStore().transactions.listNewestFirst({ limit: 0, after: null })).rejects.toThrow(RangeError);
  });

  it("changes and clears a category", async () => {
    const { transactions } = createTestStore();
    await transactions.saveAll([aTransaction({ id: "t1", categoryId: null })]);

    await transactions.setCategory("t1", byUser("takeaways"));
    expect((await transactions.findById("t1"))?.categoryId).toBe("takeaways");

    await transactions.setCategory("t1", null);
    expect(await transactions.findById("t1")).toMatchObject({ categoryId: null, categorySource: null });
  });

  it("rejects a category that does not exist", async () => {
    const { transactions } = createTestStore();
    await transactions.saveAll([aTransaction({ id: "t1" })]);

    await expect(transactions.setCategory("t1", byUser("made-up"))).rejects.toMatchObject({
      cause: { message: expect.stringMatching(/FOREIGN KEY/) as unknown },
    });
    expect((await transactions.findById("t1"))?.categoryId).toBe("groceries");
  });

  it("summarises money in, money out and per-category totals for a period", async () => {
    const { transactions } = createTestStore();
    await transactions.saveAll([
      aTransaction({ id: "salary", date: "2026-11-25", amount: money(1_845_000), categoryId: "income" }),
      aTransaction({ id: "shop1", date: "2026-11-26", amount: money(-34_260), categoryId: "groceries" }),
      aTransaction({ id: "shop2", date: "2026-11-30", amount: money(-112_045), categoryId: "groceries" }),
      aTransaction({ id: "refund", date: "2026-11-28", amount: money(5_000), categoryId: "groceries" }),
      aTransaction({ id: "unknown", date: "2026-11-27", amount: money(-18_800), categoryId: null }),
      aTransaction({ id: "outside", date: "2026-12-01", amount: money(-99_999), categoryId: "groceries" }),
    ]);

    const summary = await transactions.summarise("2026-11-25", "2026-11-30");

    expect(summary.moneyIn).toEqual(money(1_850_000));
    expect(summary.moneyOut).toEqual(money(-165_105));
    expect(summary.byCategory).toEqual([
      { categoryId: "groceries", total: money(-141_305), count: 3 },
      { categoryId: null, total: money(-18_800), count: 1 },
      { categoryId: "income", total: money(1_845_000), count: 1 },
    ]);
  });

  it("summarises an empty period as zeroes", async () => {
    const summary = await createTestStore().transactions.summarise("2026-01-01", "2026-01-31");

    expect(summary).toEqual({ moneyIn: money(0), moneyOut: money(0), byCategory: [] });
  });

  it("deletes every transaction", async () => {
    const { transactions } = createTestStore();
    await transactions.saveAll([aTransaction({ id: "a" }), aTransaction({ id: "b" })]);

    await transactions.deleteAll();

    expect(await transactions.count()).toBe(0);
  });
});

describe("transaction queries use the indexes", () => {
  async function plan(sql: string) {
    const driver = createNodeSqliteDriver();
    const store = createStore(() => Promise.resolve(driver), { merchants: firstWordMerchants });
    await store.transactions.count(); // opens and migrates
    const rows = await driver.query({ sql: `EXPLAIN QUERY PLAN ${sql}`, params: [] });
    return rows.map((row) => String(row["detail"])).join(" | ");
  }

  it("serves the newest-first page from the (date, id) index, with no sort step", async () => {
    const detail = await plan(
      "SELECT * FROM transactions WHERE (date, id) < ('2026-01-01', 'x') ORDER BY date DESC, id DESC LIMIT 51",
    );
    expect(detail).toContain("transactions_date_id_idx");
    expect(detail).not.toContain("TEMP B-TREE");
  });

  it("serves a date range (Home summary) from the date index", async () => {
    const detail = await plan(
      "SELECT category_id, sum(amount_cents) FROM transactions WHERE date >= '2026-11-01' AND date <= '2026-11-30' GROUP BY category_id",
    );
    expect(detail).toContain("transactions_date_id_idx");
  });

  it("serves the Needs a category list from the category index, with no sort step", async () => {
    const detail = await plan("SELECT * FROM transactions WHERE category_id IS NULL ORDER BY date DESC, id DESC LIMIT 51");
    expect(detail).toContain("transactions_category_date_idx");
    expect(detail).not.toContain("TEMP B-TREE");
  });

  it("finds one merchant's rows (Apply to all) from the merchant index", async () => {
    const detail = await plan("SELECT count(*) FROM transactions WHERE merchant_key = 'kwikspar'");
    expect(detail).toContain("transactions_merchant_key_idx");
  });

  it("serves a category's history from the category index", async () => {
    const detail = await plan("SELECT * FROM transactions WHERE category_id = 'groceries' ORDER BY date DESC, id DESC LIMIT 51");
    expect(detail).toContain("transactions_category_date_idx");
    expect(detail).not.toContain("TEMP B-TREE");
  });
});

describe("data on disk", () => {
  let directory: string | null = null;
  afterEach(() => {
    if (directory !== null) rmSync(directory, { recursive: true, force: true });
    directory = null;
  });

  it("is still there after the app closes and opens the database again", async () => {
    directory = mkdtempSync(join(tmpdir(), "checkzy-db-"));
    const path = join(directory, "checkzy.db");
    const before = createTestStore({ path });
    await before.transactions.saveAll([aTransaction({ id: "t1", categoryId: null })]);
    await before.transactions.setCategory("t1", byUser("takeaways"));
    await before.settings.set("payday", "25");
    // On the Node test driver this only closes the connection; Windows cannot delete the file while it is open.
    await before.database.eraseAll();

    const after = createTestStore({ path });

    expect((await after.transactions.findById("t1"))?.categoryId).toBe("takeaways");
    expect(await after.settings.get("payday")).toBe("25");
    expect(await after.categories.list()).toHaveLength(16);
    await after.database.eraseAll();
  });
});
