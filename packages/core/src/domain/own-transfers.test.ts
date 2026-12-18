import { describe, expect, it } from "vitest";
import { money } from "./money";
import { matchOwnTransfers, type TransferCandidate } from "./own-transfers";

/** A row in account "a" (or another), categorised by the rules as a transfer out or income in. */
function row(id: string, accountId: string, date: string, cents: number, overrides: Partial<TransferCandidate> = {}): TransferCandidate {
  return { id, accountId, date, amount: money(cents), categoryId: cents < 0 ? "transfers" : "income", categorySource: "rule", ...overrides };
}

const pairs = (...rows: TransferCandidate[]) => [...matchOwnTransfers(rows)].map(([id, other]) => `${id}>${other.otherId}`).sort();

describe("matchOwnTransfers", () => {
  it("the ticket example: R2 000 from Capitec to FNB, both sides", () => {
    const matched = matchOwnTransfers([row("out", "capitec:a", "2026-12-01", -200_000), row("in", "fnb:b", "2026-12-01", 200_000)]);
    expect(matched.get("out")).toEqual({ otherId: "in", otherAccountId: "fnb:b" });
    expect(matched.get("in")).toEqual({ otherId: "out", otherAccountId: "capitec:a" });
  });

  it.each([
    ["2026-11-29", false],
    ["2026-11-30", true],
    ["2026-12-04", true],
    ["2026-12-05", false],
  ])("paid on 1 Dec and received on %s: %s", (date, expected) => {
    expect(pairs(row("out", "a", "2026-12-01", -200_000), row("in", "b", date, 200_000)).length > 0).toBe(expected);
  });

  it("needs the same amount and two different accounts", () => {
    expect(pairs(row("out", "a", "2026-12-01", -200_000), row("in", "b", "2026-12-01", 199_999))).toEqual([]);
    expect(pairs(row("out", "a", "2026-12-01", -200_000), row("in", "a", "2026-12-01", 200_000))).toEqual([]);
  });

  it("never hides a purchase or an uncategorised payment, whatever came in", () => {
    const received = row("in", "b", "2026-12-01", 20_000);
    expect(pairs(row("out", "a", "2026-12-01", -20_000, { categoryId: "groceries" }), received)).toEqual([]);
    expect(pairs(row("out", "a", "2026-12-01", -20_000, { categoryId: null, categorySource: null }), received)).toEqual([]);
  });

  it("the user undoes a wrong match with a category on either side", () => {
    const out = row("out", "a", "2026-12-01", -20_000);
    const received = row("in", "b", "2026-12-01", 20_000);
    expect(pairs({ ...out, categoryId: "other", categorySource: "user" }, received)).toEqual([]);
    expect(pairs(out, { ...received, categoryId: "income", categorySource: "user" })).toEqual([]);
    expect(pairs({ ...out, categorySource: "user" }, { ...received, categoryId: "transfers", categorySource: "user" })).toEqual(["in>out", "out>in"]);
  });

  it("uses each row once and pairs the closest dates", () => {
    const rows = [
      row("out1", "a", "2026-12-01", -50_000),
      row("out2", "a", "2026-12-03", -50_000),
      row("in", "b", "2026-12-03", 50_000),
    ];
    expect(pairs(...rows)).toEqual(["in>out2", "out2>in"]);
    expect(pairs(...[...rows].reverse())).toEqual(["in>out2", "out2>in"]);
  });
});
