// @vitest-environment node
import { applyToMerchant, changeCategory, merchantKey, type Transaction } from "@checkzy/core";
import { FIXTURES, readFixture } from "@checkzy/statement-parsers/testing";
import { beforeAll, describe, expect, it } from "vitest";
import { createTestContainer, preloadFixturePages } from "../../app/test-utils";

/* Synthetic fixture statements only (packages/statement-parsers/fixtures/*.fake.pdf). */

beforeAll(() => preloadFixturePages([FIXTURES.threeMonth, FIXTURES.octoberOverlap]), 30_000);

async function allRows(container: Awaited<ReturnType<typeof createTestContainer>>): Promise<Transaction[]> {
  return [...(await container.transactions.listBetween("2000-01-01", "2100-01-01"))];
}

describe("user merchant rules and the next import", () => {
  it("a rule made after one import categorises that merchant's new rows in the next, as the user's choice", async () => {
    const container = await createTestContainer({ seed: false });
    // October first; the 3-month statement later brings that merchant's other months.
    await container.statementImporter.importStatement({ bytes: readFixture(FIXTURES.octoberOverlap) });
    const october = await allRows(container);
    const grocer = october.find((row) => row.description.includes("Sample Grocer") && !row.description.startsWith("Fee: "));
    if (grocer === undefined) throw new Error("fixture has no Sample Grocer row");
    const key = merchantKey(grocer.description, container.merchants);
    expect(grocer).toMatchObject({ categoryId: "groceries", categorySource: "rule" });

    await changeCategory(container, grocer.id, "shopping");
    await applyToMerchant(container, grocer.id);
    await container.statementImporter.importStatement({ bytes: readFixture(FIXTURES.threeMonth) });

    const sameMerchant = (await allRows(container)).filter((row) => merchantKey(row.description, container.merchants) === key);
    const octoberIds = new Set(october.map((row) => row.id));
    const newRows = sameMerchant.filter((row) => !octoberIds.has(row.id));
    expect(newRows.length).toBeGreaterThan(0);
    expect(sameMerchant.every((row) => row.categoryId === "shopping" && row.categorySource === "user")).toBe(true);
  });

  it("a re-import never overwrites a category the user set, even when their merchant rule says otherwise", async () => {
    const container = await createTestContainer({ seed: false });
    await container.statementImporter.importStatement({ bytes: readFixture(FIXTURES.octoberOverlap) });
    const grocerRows = (await allRows(container)).filter(
      (row) => row.description.includes("Sample Grocer") && !row.description.startsWith("Fee: "),
    );
    const [first, second] = grocerRows;
    if (first === undefined || second === undefined) throw new Error("fixture needs two Sample Grocer rows");

    const key = merchantKey(first.description, container.merchants);
    if (key === null) throw new Error("no merchant");
    // The whole merchant goes to shopping, then (with the rule off) one row to entertainment by hand, then the rule is back on.
    await changeCategory(container, first.id, "shopping");
    await applyToMerchant(container, first.id);
    await container.merchantRules.delete(key);
    await changeCategory(container, second.id, "entertainment");
    await container.merchantRules.save({ merchantKey: key, merchantName: container.merchants.merchantName(first.description), categoryId: "shopping" });

    // The 3-month statement contains October again: the overlap must keep the user's choices.
    await container.statementImporter.importStatement({ bytes: readFixture(FIXTURES.threeMonth) });

    expect(await container.transactions.findById(second.id)).toMatchObject({ categoryId: "entertainment", categorySource: "user" });
    expect(await container.transactions.findById(first.id)).toMatchObject({ categoryId: "shopping", categorySource: "user" });
  });
});
