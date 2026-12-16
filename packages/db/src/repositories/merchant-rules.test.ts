import { describe, expect, it } from "vitest";
import { createTestStore } from "../testing";
import { aTransaction } from "../testing/fixtures";

/* Everything here is invented test data. */

const rule = { merchantKey: "kwikspar", merchantName: "Kwikspar", categoryId: "takeaways" };

describe("merchant rule repository", () => {
  it("saves, finds and lists a rule", async () => {
    const { merchantRules } = createTestStore();
    await merchantRules.save(rule);
    expect(await merchantRules.findByMerchantKey("kwikspar")).toEqual(rule);
    expect(await merchantRules.list()).toEqual([rule]);
    expect(await merchantRules.findByMerchantKey("engen")).toBeNull();
  });

  it("keeps one rule per merchant: saving again replaces the category", async () => {
    const { merchantRules } = createTestStore();
    await merchantRules.save(rule);
    await merchantRules.save({ ...rule, categoryId: "groceries" });
    expect(await merchantRules.list()).toEqual([{ ...rule, categoryId: "groceries" }]);
  });

  it("deletes a rule", async () => {
    const { merchantRules } = createTestStore();
    await merchantRules.save(rule);
    await merchantRules.delete("kwikspar");
    expect(await merchantRules.list()).toEqual([]);
  });

  it("rejects a category that does not exist", async () => {
    const { merchantRules } = createTestStore();
    await expect(merchantRules.save({ ...rule, categoryId: "made-up" })).rejects.toThrow();
  });
});

describe("re-imports and the categorisation source", () => {
  it("a re-import never overwrites the user's category or its source, even when a rule now disagrees", async () => {
    const { transactions } = createTestStore();
    await transactions.saveAll([aTransaction({ id: "t1", categoryId: "groceries", categorySource: "rule" })]);
    await transactions.setCategory("t1", { categoryId: "shopping", source: "user" });

    await transactions.saveAll([aTransaction({ id: "t1", categoryId: "takeaways", categorySource: "user" })]);

    expect(await transactions.findById("t1")).toMatchObject({ categoryId: "shopping", categorySource: "user" });
  });

  it("a row that still needed a category takes the re-import's category and source (a user rule's, say)", async () => {
    const { transactions } = createTestStore();
    await transactions.saveAll([aTransaction({ id: "t1", categoryId: null, categorySource: null })]);

    await transactions.saveAll([aTransaction({ id: "t1", categoryId: "takeaways", categorySource: "user" })]);

    expect(await transactions.findById("t1")).toMatchObject({ categoryId: "takeaways", categorySource: "user" });
  });

  it("an existing rule-categorised row keeps its source when re-imported", async () => {
    const { transactions } = createTestStore();
    await transactions.saveAll([aTransaction({ id: "t1", categoryId: "groceries", categorySource: "rule" })]);
    await transactions.saveAll([aTransaction({ id: "t1", categoryId: null, categorySource: null })]);
    expect(await transactions.findById("t1")).toMatchObject({ categoryId: "groceries", categorySource: "rule" });
  });

  it("a source without a category is never stored", async () => {
    const { transactions } = createTestStore();
    await transactions.saveAll([aTransaction({ id: "t1", categoryId: null, categorySource: "rule" })]);
    expect(await transactions.findById("t1")).toMatchObject({ categoryId: null, categorySource: null });
  });
});
