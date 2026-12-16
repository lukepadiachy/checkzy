import {
  matchesSearch,
  money,
  parseTransactionSearch,
  type MerchantNormaliser,
  type Transaction,
  type TransactionFilter,
} from "@checkzy/core";
import { describe, expect, it } from "vitest";
import { createTestStore } from "../testing";
import { aTransaction } from "../testing/fixtures";

/* Everything here is invented test data. */

/** Like the app's normaliser for these rows: "PNP ..." is "Pick n Pay", otherwise the second word. */
const merchants: MerchantNormaliser = {
  merchantName(description) {
    if (description.startsWith("PNP")) return "Pick n Pay";
    const word = description.split(" ")[2] ?? "";
    return word.charAt(0) + word.slice(1).toLowerCase();
  },
};

const ROWS: readonly Transaction[] = [
  aTransaction({ id: "k1", date: "2026-12-11", description: "POS PURCHASE KWIKSPAR SAMPLE 0000*0000", amount: money(-34_260) }),
  aTransaction({ id: "k2", date: "2026-12-09", description: "POS PURCHASE KWIKSPAR OTHER 0001", amount: money(-12_000) }),
  aTransaction({ id: "p1", date: "2026-12-11", description: "PNP SAMPLE 0000", amount: money(-34_299) }),
  aTransaction({ id: "s1", date: "2026-12-10", description: "SALARY SAMPLE EMPLOYER", amount: money(34_260), categoryId: "income" }),
  aTransaction({ id: "u1", date: "2026-12-10", description: "POS PURCHASE SAMPLE_STALL 50% 0000", amount: money(-500), categoryId: null, categorySource: null }),
  aTransaction({ id: "f1", date: "2026-12-11", description: "Fee: POS PURCHASE KWIKSPAR SAMPLE 0000", amount: money(-600), categoryId: "bank-fees" }),
];

async function storeWithRows() {
  const store = createTestStore({ merchants });
  await store.transactions.saveAll(ROWS);
  return store;
}

const search = (query: string): TransactionFilter => ({ category: { kind: "all" }, search: parseTransactionSearch(query) });

async function idsFor(filter: TransactionFilter): Promise<string[]> {
  const store = await storeWithRows();
  const page = await store.transactions.listNewestFirst({ limit: 50, after: null, filter });
  return page.items.map((row) => row.id).sort();
}

describe("search", () => {
  it('"kwik" finds only the Kwikspar rows (statement line, any case)', async () => {
    expect(await idsFor(search("kwik"))).toEqual(["f1", "k1", "k2"]);
  });

  it("finds by the cleaned merchant name when the statement line abbreviates it", async () => {
    expect(await idsFor(search("pick n"))).toEqual(["p1"]);
  });

  it('"342.60" finds the money out and the money in of exactly R342.60', async () => {
    expect(await idsFor(search("342.60"))).toEqual(["k1", "s1"]);
  });

  it.each(["342,60", "R342.60", "-342.60", "-R342.60"])('"%s" finds the -R342.60 purchase', async (query) => {
    expect(await idsFor(search(query))).toContain("k1");
  });

  it('"-342.60" leaves out money in', async () => {
    expect(await idsFor(search("-342.60"))).toEqual(["k1"]);
  });

  it('"342" finds every amount from R342.00 to R342.99', async () => {
    expect(await idsFor(search("342"))).toEqual(["k1", "p1", "s1"]);
  });

  it("treats % and _ as plain characters, not wildcards", async () => {
    expect(await idsFor(search("50%"))).toEqual(["u1"]);
    // As a wildcard, "_" would match the space in "SAMPLE 0000".
    expect(await idsFor(search("le_0"))).toEqual([]);
  });

  it("agrees with core's matchesSearch for every query and row", async () => {
    const store = await storeWithRows();
    for (const query of ["kwik", "KWIK", "pick", "sample", "342.60", "-342.60", "+342.60", "342", "5", "50%", "fee:", "zzz"]) {
      const parsed = parseTransactionSearch(query);
      const page = await store.transactions.listNewestFirst({ limit: 50, after: null, filter: search(query) });
      const expected = ROWS.filter((row) =>
        matchesSearch(parsed, {
          description: row.description,
          merchantName: row.description.startsWith("Fee: ") ? "" : merchants.merchantName(row.description),
          amountCents: row.amount.cents,
        }),
      );
      expect(page.items.map((row) => row.id).sort(), query).toEqual(expected.map((row) => row.id).sort());
    }
  });
});

describe("category chips", () => {
  it("Needs a category lists only rows without one", async () => {
    expect(await idsFor({ category: { kind: "needs-category" }, search: { kind: "none" } })).toEqual(["u1"]);
  });

  it("a category chip and a search combine", async () => {
    expect(await idsFor({ category: { kind: "category", categoryId: "groceries" }, search: parseTransactionSearch("kwik") })).toEqual([
      "k1",
      "k2",
    ]);
  });
});

describe("day totals", () => {
  it("are the whole day's total even when the page ends part-way through the day", async () => {
    const store = await storeWithRows();
    const page = await store.transactions.listNewestFirst({ limit: 1, after: null });
    expect(page.items).toHaveLength(1);
    expect(page.dayTotals).toEqual([{ date: "2026-12-11", total: money(-34_260 - 34_299 - 600) }]);
  });

  it("only count the rows that match the filter", async () => {
    const store = await storeWithRows();
    const page = await store.transactions.listNewestFirst({ limit: 50, after: null, filter: search("kwik") });
    expect(page.dayTotals).toEqual(
      expect.arrayContaining([
        { date: "2026-12-11", total: money(-34_860) },
        { date: "2026-12-09", total: money(-12_000) },
      ]),
    );
  });
});

describe("Needs a category count", () => {
  it("counts rows without a category and drops when one is given", async () => {
    const store = await storeWithRows();
    expect(await store.transactions.countUncategorised()).toBe(1);
    await store.transactions.setCategory("u1", { categoryId: "other", source: "user" });
    expect(await store.transactions.countUncategorised()).toBe(0);
  });
});

describe("one merchant's transactions", () => {
  it("are counted and recategorised together, by the user, leaving fee parts and other merchants alone", async () => {
    const store = await storeWithRows();
    expect(await store.transactions.countForMerchant("kwikspar")).toBe(2);

    const changed = await store.transactions.setCategoryForMerchant("kwikspar", { categoryId: "takeaways", source: "user" });

    expect(changed).toBe(2);
    for (const id of ["k1", "k2"]) {
      expect(await store.transactions.findById(id)).toMatchObject({ categoryId: "takeaways", categorySource: "user" });
    }
    expect(await store.transactions.findById("f1")).toMatchObject({ categoryId: "bank-fees", categorySource: "rule" });
    expect(await store.transactions.findById("p1")).toMatchObject({ categoryId: "groceries" });
  });

  it("an empty key matches nothing", async () => {
    const store = await storeWithRows();
    expect(await store.transactions.countForMerchant("")).toBe(0);
    expect(await store.transactions.setCategoryForMerchant("", { categoryId: "other", source: "user" })).toBe(0);
  });
});
