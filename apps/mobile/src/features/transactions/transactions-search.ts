import type { CategoryFilter } from "@checkzy/core";
import { isCategoryId } from "./categories";

/** `?filter=` value for the "Needs a category" chip (07 Import result links here). */
export const NEEDS_CATEGORY = "needs-category";

/** The CHE-6 deep link; it now redirects to /transactions?filter=needs-category. */
export const NEEDS_CATEGORY_PATH = "/transactions/needs-category";

/** /transactions search params: which chip is on. Search text stays on the screen (not every keystroke in history). */
export interface TransactionsSearch {
  readonly filter?: string;
  /** One account's transactions only; the screen ignores an account it doesn't know. */
  readonly account?: string;
}

/** Keeps only a filter the screen knows; anything else shows everything. */
export function validateTransactionsSearch(search: Record<string, unknown>): TransactionsSearch {
  const { filter, account } = search;
  return {
    ...(filter === NEEDS_CATEGORY || isCategoryId(filter) ? { filter } : {}),
    ...(typeof account === "string" && account !== "" ? { account } : {}),
  };
}

export function toCategoryFilter(filter: string | undefined): CategoryFilter {
  if (filter === NEEDS_CATEGORY) return { kind: "needs-category" };
  if (isCategoryId(filter)) return { kind: "category", categoryId: filter };
  return { kind: "all" };
}
