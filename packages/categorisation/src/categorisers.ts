import {
  merchantKey,
  type Categorisation,
  type Categoriser,
  type CategoryId,
  type MerchantNormaliser,
  type MerchantRule,
  type StatementRow,
} from "@checkzy/core";
import { CAPITEC_CATEGORY_KEYWORDS, UNKNOWN_BANK_CATEGORIES } from "./capitec-categories";
import { merchantNormaliser } from "./merchant-names";
import { createPhraseMatcher, normalise } from "./phrase-matcher";
import { SA_DICTIONARY } from "./sa-merchants";

/** Chain of Responsibility: the first link with an answer wins; CHE-11 adds the embedding and LLM links. */
export function createCategoriserChain(links: readonly Categoriser[]): Categoriser {
  return {
    async categorise(row) {
      for (const link of links) {
        const categorisation = await link.categorise(row);
        if (categorisation !== null) return categorisation;
      }
      return null;
    },
  };
}

function byRule(categoryId: CategoryId | null): Promise<Categorisation | null> {
  return Promise.resolve(categoryId === null ? null : { categoryId, source: "rule" });
}

/** A fee line (its own row, or the fee part of a payment) is always a bank fee. */
export const feeCategoriser: Categoriser = {
  categorise: (row) => byRule(row.isFee ? "bank-fees" : null),
};

/** The South African merchant and keyword dictionary, on the row's description. */
export function createDictionaryCategoriser(dictionary = SA_DICTIONARY): Categoriser {
  const matcher = createPhraseMatcher(dictionary);
  return { categorise: (row) => byRule(matcher.match(row.description)) };
}

/** The user's merchant rules ("Apply to all Kwikspar transactions"), on the row's merchant. */
export function createUserRuleCategoriser(
  rules: readonly MerchantRule[],
  normaliser: MerchantNormaliser = merchantNormaliser,
): Categoriser {
  const byMerchant = new Map(rules.map((rule) => [rule.merchantKey, rule.categoryId]));
  return {
    categorise(row) {
      const key = merchantKey(row.description, normaliser);
      const categoryId = key === null ? undefined : byMerchant.get(key);
      return Promise.resolve(categoryId === undefined ? null : { categoryId, source: "user" });
    },
  };
}

/** Interest is income when it comes in, and a bank charge when it goes out. */
function bySign(categoryId: CategoryId, row: StatementRow): CategoryId {
  if (categoryId === "income" && row.amount.cents < 0 && /\binterest\b/.test(normalise(row.bankCategory ?? ""))) {
    return "bank-fees";
  }
  return categoryId;
}

/** The bank's own label for the row (Capitec prints one), when the dictionary had no answer. */
export function createBankCategoryCategoriser(keywords = CAPITEC_CATEGORY_KEYWORDS): Categoriser {
  const matcher = createPhraseMatcher(keywords);
  const unknown = new Set<string>(UNKNOWN_BANK_CATEGORIES);
  return {
    categorise(row) {
      if (row.bankCategory === null || unknown.has(normalise(row.bankCategory))) return byRule(null);
      const categoryId = matcher.match(row.bankCategory);
      return byRule(categoryId === null ? null : bySign(categoryId, row));
    },
  };
}

/** The built-in rules: fees, then the dictionary, then the bank's label. */
export function createRuleCategoriser(): Categoriser {
  return createCategoriserChain([feeCategoriser, createDictionaryCategoriser(), createBankCategoryCategoriser()]);
}

/**
 * The chain the import uses: fees, then the user's merchant rules, then the built-in rules.
 * User rules beat the dictionary and the bank's label; fees stay first because the fee part of a
 * row carries the merchant's name ("Fee: Kwikspar ...") but is always the bank's charge.
 */
export function createImportCategoriser(
  rules: readonly MerchantRule[],
  normaliser: MerchantNormaliser = merchantNormaliser,
): Categoriser {
  return createCategoriserChain([
    feeCategoriser,
    createUserRuleCategoriser(rules, normaliser),
    createDictionaryCategoriser(),
    createBankCategoryCategoriser(),
  ]);
}
