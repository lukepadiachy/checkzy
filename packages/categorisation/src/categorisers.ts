import type { Categoriser, CategoryId, StatementRow } from "@checkzy/core";
import { CAPITEC_CATEGORY_KEYWORDS, UNKNOWN_BANK_CATEGORIES } from "./capitec-categories";
import { createPhraseMatcher, normalise } from "./phrase-matcher";
import { SA_DICTIONARY } from "./sa-merchants";

/** Chain of Responsibility: the first link with an answer wins; later tickets add links (user rules, embeddings, LLM). */
export function createCategoriserChain(links: readonly Categoriser[]): Categoriser {
  return {
    async categorise(row) {
      for (const link of links) {
        const categoryId = await link.categorise(row);
        if (categoryId !== null) return categoryId;
      }
      return null;
    },
  };
}

/** A fee line (its own row, or the fee part of a payment) is always a bank fee. */
export const feeCategoriser: Categoriser = {
  categorise: (row) => Promise.resolve(row.isFee ? "bank-fees" : null),
};

/** The South African merchant and keyword dictionary, on the row's description. */
export function createDictionaryCategoriser(dictionary = SA_DICTIONARY): Categoriser {
  const matcher = createPhraseMatcher(dictionary);
  return { categorise: (row) => Promise.resolve(matcher.match(row.description)) };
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
      if (row.bankCategory === null || unknown.has(normalise(row.bankCategory))) return Promise.resolve(null);
      const categoryId = matcher.match(row.bankCategory);
      return Promise.resolve(categoryId === null ? null : bySign(categoryId, row));
    },
  };
}

/** The rules pipeline the import uses: fees, then the dictionary, then the bank's label. */
export function createRuleCategoriser(): Categoriser {
  return createCategoriserChain([feeCategoriser, createDictionaryCategoriser(), createBankCategoryCategoriser()]);
}
