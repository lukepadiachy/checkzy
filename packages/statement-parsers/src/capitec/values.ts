import { money, type IsoDate, type Money } from "@checkzy/core";

/** "1 234.56", "-R1 234.56" and the like, parsed as digits, never through a float. */
const AMOUNT = /^(-)?R?(\d{1,3}(?: \d{3})*|\d+)\.(\d{2})$/;

/** Ordinary, no-break and narrow no-break spaces. */
const SPACES = /[\u0020\u00a0\u202f]+/g;

function normalise(text: string): string {
  return text.replace(SPACES, " ").replace(/^-\s*R\s*/, "-R").replace(/^R\s*/, "R").trim();
}

export function isAmount(text: string): boolean {
  return AMOUNT.test(normalise(text));
}

/** Integer cents, or null when the text is not an amount. */
export function parseAmount(text: string): Money | null {
  const match = AMOUNT.exec(normalise(text));
  if (match === null) return null;
  const [, minus, rands = "", cents = ""] = match;
  const value = Number(rands.replaceAll(" ", "")) * 100 + Number(cents);
  return money(minus === undefined ? value : -value);
}

const DATE = /^(\d{2})\/(\d{2})\/(\d{4})$/;

export function isDate(text: string): boolean {
  return DATE.test(text);
}

/** "25/11/2026" (day first, as Capitec prints it) to "2026-11-25"; null if not a real date. */
export function parseDate(text: string): IsoDate | null {
  const match = DATE.exec(text);
  if (match === null) return null;
  const [, day = "", month = "", year = ""] = match;
  const date = new Date(Date.UTC(Number(year), Number(month) - 1, Number(day)));
  const valid = date.getUTCDate() === Number(day) && date.getUTCMonth() === Number(month) - 1;
  return valid ? `${year}-${month}-${day}` : null;
}
