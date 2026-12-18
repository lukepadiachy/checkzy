import { describe, expect, it } from "vitest";
import { staleAccounts } from "./statement-freshness";

const SINCE = "2026-09-25";
const at = (bankId: string, periodEnd: string) => ({ bankId, accountRef: "ref", periodEnd });
/** One account's statements: the end date when stale, otherwise null. */
function staleEnd(today: string, ...ends: string[]): string | null {
  return staleAccounts(ends.map((end) => at("capitec", end)), today, SINCE)[0]?.end ?? null;
}

describe("one account", () => {
  it("the ticket example: ends 30 Nov, today 16 Dec, is stale", () => {
    expect(staleEnd("2026-12-16", "2026-11-30")).toBe("2026-11-30");
  });

  it("ending today or yesterday is current", () => {
    expect(staleEnd("2026-12-16", "2026-12-16")).toBeNull();
    expect(staleEnd("2026-12-16", "2026-12-15")).toBeNull();
  });

  it("two days before today is stale (the threshold is more than one day)", () => {
    expect(staleEnd("2026-12-16", "2026-12-14")).toBe("2026-12-14");
  });

  it("only the newest statement counts, whatever the order", () => {
    expect(staleEnd("2026-12-16", "2026-10-31", "2026-12-16")).toBeNull();
    expect(staleEnd("2026-12-16", "2026-11-30", "2026-10-31")).toBe("2026-11-30");
  });

  it("counts across a month and a year end", () => {
    expect(staleEnd("2027-01-01", "2026-12-31")).toBeNull();
    expect(staleEnd("2027-01-01", "2026-12-30")).toBe("2026-12-30");
  });

  it("a statement ending after today is not stale", () => {
    expect(staleEnd("2026-12-16", "2026-12-20")).toBeNull();
  });

  it("still hints when the only statement is very old", () => {
    expect(staleEnd("2026-12-16", "2025-01-31")).toBe("2025-01-31");
  });

  it("no statement (sample rows only) gives no hint", () => {
    expect(staleAccounts([], "2026-12-16", SINCE)).toEqual([]);
  });
});

describe("several accounts", () => {
  it("names only the account that is out of date", () => {
    expect(staleAccounts([at("capitec", "2026-12-15"), at("fnb", "2026-11-30")], "2026-12-16", SINCE)).toEqual([
      { accountId: "fnb:ref", end: "2026-11-30" },
    ]);
  });

  it("lists every account that is out of date, oldest first", () => {
    const stale = staleAccounts([at("capitec", "2026-11-30"), at("fnb", "2026-10-31")], "2026-12-16", SINCE);
    expect(stale.map((account) => account.end)).toEqual(["2026-10-31", "2026-11-30"]);
  });

  it("does not nag about an account with nothing in the last three cycles", () => {
    expect(staleAccounts([at("capitec", "2026-12-15"), at("fnb", "2026-03-31")], "2026-12-16", SINCE)).toEqual([]);
  });
});
