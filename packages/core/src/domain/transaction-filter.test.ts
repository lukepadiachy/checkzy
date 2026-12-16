import { describe, expect, it } from "vitest";
import { matchesSearch, parseTransactionSearch, type TransactionSearch } from "./transaction-filter";

/* Everything here is invented test data. */

const exact = (cents: number, sign: "any" | "out" | "in" = "any"): TransactionSearch => ({
  kind: "amount",
  minCents: cents,
  maxCents: cents,
  sign,
});

describe("parseTransactionSearch: amounts", () => {
  it.each([
    ["342.60", exact(34_260)],
    ["342,60", exact(34_260)],
    ["R342.60", exact(34_260)],
    ["r 342.60", exact(34_260)],
    ["-342.60", exact(34_260, "out")],
    ["−R342.60", exact(34_260, "out")],
    ["R-342.60", exact(34_260, "out")],
    ["+18 450.00", exact(1_845_000, "in")],
    ["342.6", exact(34_260)],
    ["342,6", exact(34_260)],
    ["1 120.45", exact(112_045)],
    ["1 120,45", exact(112_045)],
    ["1,120.45", exact(112_045)],
    ["0.99", exact(99)],
  ])("%s is an exact amount", (query, expected) => {
    expect(parseTransactionSearch(query)).toEqual(expected);
  });

  it.each([
    ["342", 34_200, 34_299],
    ["342.", 34_200, 34_299],
    ["R342", 34_200, 34_299],
    ["1,120", 112_000, 112_099],
    ["1 120", 112_000, 112_099],
  ])("%s (no cents) matches the whole rand", (query, minCents, maxCents) => {
    expect(parseTransactionSearch(query)).toEqual({ kind: "amount", minCents, maxCents, sign: "any" });
  });

  it.each(["342.605", "3.4.2", "12,34,56", "1234567890123", "R", "-", "R-"])("%s is not an amount, so it is text", (query) => {
    expect(parseTransactionSearch(query).kind).toBe("text");
  });
});

describe("parseTransactionSearch: text", () => {
  it("is trimmed and lower case", () => {
    expect(parseTransactionSearch("  KwiK ")).toEqual({ kind: "text", text: "kwik" });
  });

  it("an empty or blank query searches nothing", () => {
    expect(parseTransactionSearch("")).toEqual({ kind: "none" });
    expect(parseTransactionSearch("   ")).toEqual({ kind: "none" });
  });

  it("a merchant with digits in its name is text", () => {
    expect(parseTransactionSearch("7-eleven")).toEqual({ kind: "text", text: "7-eleven" });
  });
});

describe("matchesSearch", () => {
  const kwikspar = { description: "POS PURCHASE KWIKSPAR SAMPLE 0000*0000", merchantName: "Kwikspar", amountCents: -34_260 };
  const pnp = { description: "PNP SAMPLE 0000", merchantName: "Pick n Pay", amountCents: -12_000 };
  const salary = { description: "SALARY SAMPLE EMPLOYER", merchantName: "Salary Sample Employer", amountCents: 34_260 };

  it("text matches the statement line, case-insensitively", () => {
    const search = parseTransactionSearch("kwik");
    expect([kwikspar, pnp, salary].filter((row) => matchesSearch(search, row))).toEqual([kwikspar]);
  });

  it("text matches the cleaned merchant name even when the statement line abbreviates it", () => {
    expect(matchesSearch(parseTransactionSearch("pick n"), pnp)).toBe(true);
  });

  it("an amount matches money out and in when it has no sign", () => {
    const search = parseTransactionSearch("342.60");
    expect([kwikspar, pnp, salary].filter((row) => matchesSearch(search, row))).toEqual([kwikspar, salary]);
  });

  it("a minus finds only money out, a plus only money in", () => {
    expect(matchesSearch(parseTransactionSearch("-342.60"), kwikspar)).toBe(true);
    expect(matchesSearch(parseTransactionSearch("-342.60"), salary)).toBe(false);
    expect(matchesSearch(parseTransactionSearch("+342.60"), salary)).toBe(true);
    expect(matchesSearch(parseTransactionSearch("+342.60"), kwikspar)).toBe(false);
  });

  it("an amount search never matches text that happens to contain the digits", () => {
    expect(matchesSearch(parseTransactionSearch("0000"), kwikspar)).toBe(false);
  });

  it("a whole-rand query matches every cent of that rand", () => {
    expect(matchesSearch(parseTransactionSearch("342"), kwikspar)).toBe(true);
    expect(matchesSearch(parseTransactionSearch("343"), kwikspar)).toBe(false);
  });

  it("no search matches everything", () => {
    expect(matchesSearch(parseTransactionSearch(""), pnp)).toBe(true);
  });
});
