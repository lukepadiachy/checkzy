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
  };
  const october = { ...november, id: "s-oct", periodStart: "2026-10-01", periodEnd: "2026-10-31" };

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
