import { describe, expect, it } from "vitest";
import { accountsOf } from "./account";

const at = (bankId: string, accountRef: string | null, importedAt: string) => ({ bankId, accountRef, importedAt });

describe("accountsOf", () => {
  it("lists each account once, first imported first", () => {
    const statements = [at("fnb", "b", "2026-12-03"), at("capitec", "a", "2026-12-02"), at("capitec", "a", "2026-12-01")];
    expect(accountsOf(statements)).toEqual([
      { id: "capitec:a", bankId: "capitec", number: null },
      { id: "fnb:b", bankId: "fnb", number: null },
    ]);
  });

  it("numbers several accounts at one bank", () => {
    const statements = [at("capitec", "x", "2026-12-01"), at("fnb", "b", "2026-12-02"), at("capitec", "y", "2026-12-03")];
    expect(accountsOf(statements).map((account) => account.number)).toEqual([1, null, 2]);
  });
});
