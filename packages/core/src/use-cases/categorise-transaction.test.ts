import { describe, expect, it } from "vitest";
import { merchantKey, type MerchantRule } from "../domain/merchant";
import { tx } from "../domain/testing";
import type { Transaction } from "../domain/transaction";
import type { MerchantNormaliser } from "../ports/merchant-normaliser";
import {
  applyToMerchant,
  changeCategory,
  merchantRuleStatus,
  stopApplyingToMerchant,
  TransactionNotFoundError,
  type CategoriseTransactionDeps,
} from "./categorise-transaction";

/* Everything here is invented test data. */

/** "POS KWIKSPAR SAMPLE 0001" is "Kwikspar". */
const secondWord: MerchantNormaliser = {
  merchantName: (description) => {
    const word = description.split(" ")[1] ?? "";
    return word.charAt(0) + word.slice(1).toLowerCase();
  },
};

function setup(rows: readonly Transaction[], rules: readonly MerchantRule[] = []) {
  const transactions = new Map(rows.map((row) => [row.id, row]));
  const ruleStore = new Map(rules.map((rule) => [rule.merchantKey, rule]));
  const deps: CategoriseTransactionDeps = {
    merchants: secondWord,
    transactions: {
      findById: (id) => Promise.resolve(transactions.get(id) ?? null),
      setCategory: (id, categorisation) => {
        const row = transactions.get(id);
        if (row) {
          transactions.set(id, {
            ...row,
            categoryId: categorisation?.categoryId ?? null,
            categorySource: categorisation?.source ?? null,
          });
        }
        return Promise.resolve();
      },
      setCategoryForMerchant: (key, { categoryId, source }) => {
        let changed = 0;
        for (const row of transactions.values()) {
          if (merchantKey(row.description, secondWord) !== key) continue;
          transactions.set(row.id, { ...row, categoryId, categorySource: source });
          changed += 1;
        }
        return Promise.resolve(changed);
      },
      countForMerchant: (key) =>
        Promise.resolve([...transactions.values()].filter((row) => merchantKey(row.description, secondWord) === key).length),
    },
    merchantRules: {
      findByMerchantKey: (key) => Promise.resolve(ruleStore.get(key) ?? null),
      save: (rule) => {
        ruleStore.set(rule.merchantKey, rule);
        return Promise.resolve();
      },
      delete: (key) => {
        ruleStore.delete(key);
        return Promise.resolve();
      },
    },
  };
  return { deps, transactions, rules: ruleStore };
}

const kwikspar = Array.from({ length: 7 }, (_, index) =>
  tx(`2026-12-${String(index + 1).padStart(2, "0")}`, -10_000 - index, "groceries", `POS KWIKSPAR SAMPLE 000${String(index)}`),
);
const fuel = tx("2026-12-02", -85_000, "transport-fuel", "POS ENGEN SAMPLE 0000");
const feePart = tx("2026-12-01", -500, "bank-fees", "Fee: POS KWIKSPAR SAMPLE 0000");
const [firstKwikspar] = kwikspar;
if (firstKwikspar === undefined) throw new Error("fixture");

describe("changeCategory", () => {
  it("changes only that transaction, as the user's choice, when no rule is on", async () => {
    const { deps, transactions } = setup([...kwikspar, fuel]);
    await expect(changeCategory(deps, firstKwikspar.id, "takeaways")).resolves.toBe(1);
    expect(transactions.get(firstKwikspar.id)).toMatchObject({ categoryId: "takeaways", categorySource: "user" });
    expect([...transactions.values()].filter((row) => row.categoryId === "takeaways")).toHaveLength(1);
  });

  it("with the merchant's rule on, changes the rule and every transaction of the merchant", async () => {
    const rule = { merchantKey: "kwikspar", merchantName: "Kwikspar", categoryId: "groceries" };
    const { deps, transactions, rules } = setup([...kwikspar, fuel], [rule]);
    await expect(changeCategory(deps, firstKwikspar.id, "takeaways")).resolves.toBe(7);
    expect(rules.get("kwikspar")?.categoryId).toBe("takeaways");
    expect(transactions.get(fuel.id)?.categoryId).toBe("transport-fuel");
  });

  it("rejects an unknown transaction", async () => {
    const { deps } = setup([]);
    await expect(changeCategory(deps, "missing", "groceries")).rejects.toBeInstanceOf(TransactionNotFoundError);
  });
});

describe("applyToMerchant (the switch on)", () => {
  it("updates all 7 Kwikspar transactions to this one's category, by the user, and saves a rule", async () => {
    const { deps, transactions, rules } = setup([...kwikspar, fuel]);
    await changeCategory(deps, firstKwikspar.id, "takeaways");
    await expect(applyToMerchant(deps, firstKwikspar.id)).resolves.toBe(7);

    const updated = kwikspar.map((row) => transactions.get(row.id));
    expect(updated.every((row) => row?.categoryId === "takeaways" && row.categorySource === "user")).toBe(true);
    expect(transactions.get(fuel.id)).toMatchObject({ categoryId: "transport-fuel", categorySource: "rule" });
    expect(rules.get("kwikspar")).toEqual({ merchantKey: "kwikspar", merchantName: "Kwikspar", categoryId: "takeaways" });
  });

  it("never touches the fee part of a merchant's row", async () => {
    const { deps, transactions } = setup([...kwikspar, feePart]);
    await applyToMerchant(deps, firstKwikspar.id);
    expect(transactions.get(feePart.id)?.categoryId).toBe("bank-fees");
  });

  it("needs a category first", async () => {
    const uncategorised = tx("2026-12-05", -1_000, null, "POS KWIKSPAR SAMPLE 0009");
    const { deps } = setup([uncategorised]);
    await expect(applyToMerchant(deps, uncategorised.id)).rejects.toThrow(RangeError);
  });

  it("needs a merchant", async () => {
    const { deps } = setup([feePart]);
    await expect(applyToMerchant(deps, feePart.id)).rejects.toThrow(RangeError);
  });
});

describe("stopApplyingToMerchant (the switch off)", () => {
  it("removes the rule and keeps the categories already set", async () => {
    const { deps, transactions, rules } = setup([...kwikspar]);
    await changeCategory(deps, firstKwikspar.id, "takeaways");
    await applyToMerchant(deps, firstKwikspar.id);
    await stopApplyingToMerchant(deps, firstKwikspar.id);
    expect(rules.size).toBe(0);
    expect(kwikspar.every((row) => transactions.get(row.id)?.categoryId === "takeaways")).toBe(true);
  });
});

describe("merchantRuleStatus", () => {
  it("counts the merchant's transactions and reports whether its rule is on", async () => {
    const { deps } = setup([...kwikspar, fuel]);
    await expect(merchantRuleStatus(deps, firstKwikspar)).resolves.toEqual({
      merchantKey: "kwikspar",
      merchantName: "Kwikspar",
      transactionCount: 7,
      rule: null,
    });
    await applyToMerchant(deps, firstKwikspar.id);
    await expect(merchantRuleStatus(deps, firstKwikspar)).resolves.toMatchObject({ rule: { categoryId: "groceries" } });
  });

  it("is null for a row without a merchant", async () => {
    const { deps } = setup([feePart]);
    await expect(merchantRuleStatus(deps, feePart)).resolves.toBeNull();
  });
});
