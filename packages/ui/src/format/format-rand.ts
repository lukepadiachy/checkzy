const MINUS_SIGN = "−";
const CENTS_PER_RAND = 100;

/**
 * Formats integer cents as South African Rand for display: "R1 240.50", "−R342.60", "R7.50".
 * Thousands use a normal space and negatives a real minus sign (U+2212), never colour alone.
 * Deliberately not Intl: its en-ZA output differs between engines (comma decimals, NBSP).
 */
export function formatRand(cents: number): string {
  assertCents(cents);
  const absolute = Math.abs(cents);
  const remainder = (absolute % CENTS_PER_RAND).toString().padStart(2, "0");
  return `${sign(cents)}R${grouped(Math.trunc(absolute / CENTS_PER_RAND))}.${remainder}`;
}

/** Whole rands, rounded to the nearest rand (half away from zero): "R5 200", "R2 214" for R2 213.98. */
export function formatWholeRand(cents: number): string {
  assertCents(cents);
  const rands = Math.round(Math.abs(cents) / CENTS_PER_RAND);
  return `${rands === 0 ? "" : sign(cents)}R${grouped(rands)}`;
}

function assertCents(cents: number): void {
  if (!Number.isSafeInteger(cents)) throw new RangeError(`Rand formatting expects integer cents, got ${String(cents)}`);
}

function grouped(rands: number): string {
  return rands.toString().replace(/\B(?=(\d{3})+(?!\d))/g, " ");
}

function sign(cents: number): string {
  return cents < 0 ? MINUS_SIGN : "";
}
