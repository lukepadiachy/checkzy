import { describe, expect, it } from "vitest";
import { aTransaction } from "../testing/fixtures";
import { createTestStore } from "../testing";

describe("category repository", () => {
  it("lists the default categories in picker order", async () => {
    const categories = await createTestStore().categories.list();

    expect(categories.slice(0, 3)).toEqual([
      { id: "groceries", label: "Groceries", sortOrder: 1 },
      { id: "takeaways", label: "Takeaways", sortOrder: 2 },
      { id: "transport-fuel", label: "Transport & Fuel", sortOrder: 3 },
    ]);
    expect(categories.at(-1)).toEqual({ id: "other", label: "Other", sortOrder: 16 });
  });
});

describe("settings repository", () => {
  it("returns null for a setting never saved", async () => {
    expect(await createTestStore().settings.get("payday")).toBeNull();
  });

  it("saves and overwrites a value", async () => {
    const { settings } = createTestStore();

    await settings.set("payday", "25");
    await settings.set("payday", "last-working-day");

    expect(await settings.get("payday")).toBe("last-working-day");
  });
});

describe("statement repository", () => {
  const november = {
    id: "s-nov",
    bankId: "capitec",
    periodStart: "2026-11-01",
    periodEnd: "2026-11-30",
    importedAt: "2026-12-01T08:00:00.000Z",
    accountRef: "a".repeat(64),
    fileSha256: "f".repeat(64),
    transactionCount: 1,
  };
  const october = {
    ...november,
    id: "s-oct",
    periodStart: "2026-10-01",
    periodEnd: "2026-10-31",
    fileSha256: "e".repeat(64),
  };

  it("lists statements newest period first", async () => {
    const { statements } = createTestStore();

    await statements.save(october);
    await statements.save(november);

    expect(await statements.list()).toEqual([november, october]);
  });

  it("links a transaction to the statement it came from", async () => {
    const store = createTestStore();
    await store.statements.save(november);
    await store.transactions.saveAll([aTransaction({ id: "t1", statementId: "s-nov" })]);

    expect((await store.transactions.findById("t1"))?.statementId).toBe("s-nov");
  });
});

describe("statement repository: import lookups and atomic save", () => {
  const statement = {
    id: "s-1",
    bankId: "capitec",
    periodStart: "2026-09-11",
    periodEnd: "2026-12-11",
    importedAt: "2026-12-11T08:00:00.000Z",
    accountRef: "a".repeat(64),
    fileSha256: "f".repeat(64),
    transactionCount: 2,
  };

  it("finds a statement by its file hash", async () => {
    const { statements } = createTestStore();
    await statements.save(statement);

    expect(await statements.findByFileSha256("f".repeat(64))).toEqual(statement);
    expect(await statements.findByFileSha256("0".repeat(64))).toBeNull();
  });

  it("finds a statement by account and exact period", async () => {
    const { statements } = createTestStore();
    await statements.save(statement);
    const query = { bankId: "capitec", accountRef: "a".repeat(64), periodStart: "2026-09-11", periodEnd: "2026-12-11" };

    expect(await statements.findByAccountAndPeriod(query)).toEqual(statement);
    expect(await statements.findByAccountAndPeriod({ ...query, periodEnd: "2026-12-10" })).toBeNull();
    expect(await statements.findByAccountAndPeriod({ ...query, accountRef: "b".repeat(64) })).toBeNull();
  });

  it("saves the statement and its rows together", async () => {
    const store = createTestStore();

    await store.statements.saveImport(statement, [
      aTransaction({ id: "t1", statementId: "s-1" }),
      aTransaction({ id: "t2", statementId: "s-1" }),
    ]);

    expect(await store.statements.list()).toEqual([statement]);
    expect(await store.transactions.count()).toBe(2);
  });

  it("saves neither the statement nor any row when one row is invalid", async () => {
    const store = createTestStore();
    const rows = Array.from({ length: 450 }, (_, index) => aTransaction({ id: `t${index}`, statementId: "s-1" }));
    rows[449] = aTransaction({ id: "bad", statementId: "s-1", categoryId: "not-a-category" });

    await expect(store.statements.saveImport(statement, rows)).rejects.toThrow(/FOREIGN KEY/);

    expect(await store.statements.list()).toEqual([]);
    expect(await store.transactions.count()).toBe(0);
  });

  it("keeps a re-imported row on the statement that first brought it in", async () => {
    const store = createTestStore();
    await store.statements.saveImport(statement, [aTransaction({ id: "t1", statementId: "s-1" })]);
    const later = { ...statement, id: "s-2", fileSha256: "e".repeat(64) };

    await store.statements.saveImport(later, [aTransaction({ id: "t1", statementId: "s-2" })]);

    expect((await store.transactions.findById("t1"))?.statementId).toBe("s-1");
  });
});
