import { money, type MerchantRule, type StatementRow } from "@checkzy/core";
import { describe, expect, it } from "vitest";
import { createImportCategoriser, createRuleCategoriser, createUserRuleCategoriser } from "./categorisers";

/* Everything here is invented test data. */

function row(description: string, overrides: Partial<StatementRow> = {}): StatementRow {
  return { date: "2026-12-11", description, amount: money(-34_260), balance: null, bankCategory: null, isFee: false, ...overrides };
}

const kwiksparIsTakeaways: MerchantRule = { merchantKey: "kwikspar", merchantName: "Kwikspar", categoryId: "takeaways" };

describe("user merchant rules", () => {
  it("the dictionary alone says Kwikspar is groceries", async () => {
    expect(await createRuleCategoriser().categorise(row("POS PURCHASE KWIKSPAR SAMPLE 0000*0000"))).toEqual({
      categoryId: "groceries",
      source: "rule",
    });
  });

  it("a user rule beats the dictionary, and says the user chose it", async () => {
    const categoriser = createImportCategoriser([kwiksparIsTakeaways]);
    expect(await categoriser.categorise(row("POS PURCHASE KWIKSPAR SAMPLE 0000*0000"))).toEqual({
      categoryId: "takeaways",
      source: "user",
    });
  });

  it("matches every branch and spelling that normalises to the same merchant", async () => {
    const categoriser = createUserRuleCategoriser([kwiksparIsTakeaways]);
    for (const description of ["Card Purchase: Kwikspar Sample Rosebank (Card 0000)", "KWIKSPAR SAMPLE 0001", "Kwikspar"]) {
      expect(await categoriser.categorise(row(description))).toMatchObject({ categoryId: "takeaways" });
    }
  });

  it("a user rule beats the bank's own label", async () => {
    const rule: MerchantRule = { merchantKey: "zq trading", merchantName: "Zq Trading", categoryId: "shopping" };
    const categoriser = createImportCategoriser([rule]);
    expect(await categoriser.categorise(row("Card Purchase: Zq Trading", { bankCategory: "Groceries" }))).toEqual({
      categoryId: "shopping",
      source: "user",
    });
  });

  it("the fee part of a merchant's row stays a bank fee", async () => {
    const categoriser = createImportCategoriser([kwiksparIsTakeaways]);
    const fee = row("Fee: POS PURCHASE KWIKSPAR SAMPLE 0000", { isFee: true, amount: money(-600) });
    expect(await categoriser.categorise(fee)).toEqual({ categoryId: "bank-fees", source: "rule" });
  });

  it("other merchants still use the built-in rules", async () => {
    const categoriser = createImportCategoriser([kwiksparIsTakeaways]);
    expect(await categoriser.categorise(row("Card Purchase: Engen Sample"))).toEqual({ categoryId: "transport-fuel", source: "rule" });
  });

  it("with no rules, a merchant the dictionary does not know needs a category", async () => {
    expect(await createUserRuleCategoriser([]).categorise(row("Sample Unknown Stall"))).toBeNull();
  });
});
