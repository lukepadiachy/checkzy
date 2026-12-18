import type { AccountId } from "./account";
import type { CategoryId } from "./transaction";

/*
 * Search rules (11 Transactions, "Search merchants or amounts"):
 * - A query shaped like an amount searches amounts only; anything else searches text.
 * - Amount shape: optional sign ("-", "−", "+"), optional "R", then a number. Spaces and
 *   commas may group thousands ("1 120.45", "1,120.45"); "." or "," with one or two digits
 *   after it is the decimal part ("342.60", "342,60", "342,6").
 * - With a decimal part the amount must match to the cent. Without one, every amount in that
 *   whole rand matches ("342" finds R342.00 to R342.99).
 * - "-" finds money out only, "+" money in only; no sign finds both.
 * - Text is case-insensitive and matches anywhere in the cleaned merchant name or the exact
 *   statement line ("kwik" finds "POS PURCHASE KWIKSPAR ...").
 */

export type AmountSign = "any" | "out" | "in";

export type TransactionSearch =
  | { readonly kind: "none" }
  /** Lower case, trimmed, never empty. */
  | { readonly kind: "text"; readonly text: string }
  /** Absolute cents, both inclusive. */
  | { readonly kind: "amount"; readonly minCents: number; readonly maxCents: number; readonly sign: AmountSign };

export type CategoryFilter =
  | { readonly kind: "all" }
  | { readonly kind: "needs-category" }
  | { readonly kind: "category"; readonly categoryId: CategoryId };

export interface TransactionFilter {
  readonly category: CategoryFilter;
  readonly search: TransactionSearch;
  /** One account's transactions only; every account when left out. */
  readonly accountId?: AccountId;
}

export const NO_SEARCH: TransactionSearch = { kind: "none" };
export const ALL_TRANSACTIONS: TransactionFilter = { category: { kind: "all" }, search: NO_SEARCH };

const CENTS_PER_RAND = 100;
/** Longer numbers are not amounts anyone types (and would not be safe integers in cents). */
const MAX_RAND_DIGITS = 12;
const SIGNS: Readonly<Record<string, AmountSign>> = { "-": "out", "−": "out", "–": "out", "+": "in" };
// JavaScript \s includes the no-break spaces the app uses between thousands.
const GROUP_SPACES = /\s/g;
const WHOLE = /^\d+[.,]?$/;
const COMMA_THOUSANDS = /^\d{1,3}(?:,\d{3})+$/;
const COMMA_THOUSANDS_WITH_CENTS = /^\d{1,3}(?:,\d{3})*\.\d{1,2}$/;
const WITH_CENTS = /^\d+[.,]\d{1,2}$/;

function readSignAndRand(query: string): { sign: AmountSign; rest: string } {
  let rest = query;
  let sign: AmountSign = "any";
  // Either order: "-R342.60" (how the app shows it) or "R-342.60".
  for (let pass = 0; pass < 2; pass += 1) {
    const first = rest.charAt(0);
    const signed = SIGNS[first];
    if (signed !== undefined && sign === "any") {
      sign = signed;
      rest = rest.slice(1).trimStart();
    } else if (first === "R" || first === "r") {
      rest = rest.slice(1).trimStart();
    }
  }
  return { sign, rest };
}

/** The digits of a whole-rand query ("342", "342.", "1,120"), or null when it has cents. */
function wholeRandDigits(number: string): string | null {
  if (WHOLE.test(number)) return number.replace(/[.,]$/, "");
  if (COMMA_THOUSANDS.test(number)) return number.replaceAll(",", "");
  return null;
}

/** "342.60" as "342.60", "342,6" as "342.6", "1,120.45" as "1120.45"; null when not that shape. */
function decimalDigits(number: string): string | null {
  if (COMMA_THOUSANDS_WITH_CENTS.test(number)) return number.replaceAll(",", "");
  if (WITH_CENTS.test(number)) return number.replace(",", ".");
  return null;
}

function parseAmount(query: string): TransactionSearch | null {
  const { sign, rest } = readSignAndRand(query);
  const number = rest.replace(GROUP_SPACES, "");

  const whole = wholeRandDigits(number);
  if (whole !== null) {
    if (whole.length > MAX_RAND_DIGITS) return null;
    const cents = Number(whole) * CENTS_PER_RAND;
    return { kind: "amount", minCents: cents, maxCents: cents + CENTS_PER_RAND - 1, sign };
  }

  const decimal = decimalDigits(number);
  if (decimal === null) return null;
  const [rand = "", fraction = ""] = decimal.split(".");
  if (rand.length > MAX_RAND_DIGITS) return null;
  const cents = Number(rand) * CENTS_PER_RAND + Number(fraction.padEnd(2, "0"));
  return { kind: "amount", minCents: cents, maxCents: cents, sign };
}

/** Reads what the user typed into a search (rules at the top of this file). */
export function parseTransactionSearch(query: string): TransactionSearch {
  const trimmed = query.trim();
  if (trimmed === "") return NO_SEARCH;
  return parseAmount(trimmed) ?? { kind: "text", text: trimmed.toLocaleLowerCase("en-ZA") };
}

/** What a search looks at in one transaction. */
export interface SearchableTransaction {
  readonly description: string;
  readonly merchantName: string;
  readonly amountCents: number;
}

/** The reference implementation of the rules; the database adapter must agree with it (tested). */
export function matchesSearch(search: TransactionSearch, row: SearchableTransaction): boolean {
  switch (search.kind) {
    case "none":
      return true;
    case "text":
      return (
        row.description.toLocaleLowerCase("en-ZA").includes(search.text) ||
        row.merchantName.toLocaleLowerCase("en-ZA").includes(search.text)
      );
    case "amount": {
      if (search.sign === "out" && row.amountCents >= 0) return false;
      if (search.sign === "in" && row.amountCents <= 0) return false;
      const size = Math.abs(row.amountCents);
      return size >= search.minCents && size <= search.maxCents;
    }
    default: {
      const unhandled: never = search;
      throw new Error(`Unhandled search: ${JSON.stringify(unhandled)}`);
    }
  }
}
