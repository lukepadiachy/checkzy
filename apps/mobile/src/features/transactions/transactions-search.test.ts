import { describe, expect, it } from "vitest";
import { NEEDS_CATEGORY, toCategoryFilter, validateTransactionsSearch } from "./transactions-search";

describe("transactions search params", () => {
  it("keeps the Needs a category chip and known categories", () => {
    expect(validateTransactionsSearch({ filter: NEEDS_CATEGORY })).toEqual({ filter: NEEDS_CATEGORY });
    expect(validateTransactionsSearch({ filter: "groceries" })).toEqual({ filter: "groceries" });
  });

  it("drops anything else", () => {
    expect(validateTransactionsSearch({ filter: "made-up" })).toEqual({});
    expect(validateTransactionsSearch({ filter: 3 })).toEqual({});
    expect(validateTransactionsSearch({})).toEqual({});
  });

  it("turns the chip into the repository's category filter", () => {
    expect(toCategoryFilter(NEEDS_CATEGORY)).toEqual({ kind: "needs-category" });
    expect(toCategoryFilter("groceries")).toEqual({ kind: "category", categoryId: "groceries" });
    expect(toCategoryFilter(undefined)).toEqual({ kind: "all" });
  });
});
