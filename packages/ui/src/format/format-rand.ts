const MINUS_SIGN = "−";
const CENTS_PER_RAND = 100;

/**
 * Formats integer cents as South African Rand for display: "R1 240.50", "−R342.60", "R7.50".
 * Thousands use a normal space and negatives a real minus sign (U+2212), never colour alone.
 * Deliberately not Intl: its en-ZA output differs between engines (comma decimals, NBSP).
 */
export function formatRand(cents: number): string {
  if (!Number.isSafeInteger(cents)) {
    throw new RangeError(`formatRand expects integer cents, got ${String(cents)}`);
  }
  const absolute = Math.abs(cents);
  const rands = Math.trunc(absolute / CENTS_PER_RAND).toString();
  const remainder = (absolute % CENTS_PER_RAND).toString().padStart(2, "0");
  const grouped = rands.replace(/\B(?=(\d{3})+(?!\d))/g, " ");
  const sign = cents < 0 ? MINUS_SIGN : "";
  return `${sign}R${grouped}.${remainder}`;
}
