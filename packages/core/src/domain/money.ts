/**
 * An amount of South African Rand in integer cents. Never a float, so sums are exact.
 * Negative values are money going out. Formatting for display lives in @checkzy/ui.
 */
export interface Money {
  readonly cents: number;
}

export function money(cents: number): Money {
  if (!Number.isSafeInteger(cents)) {
    throw new RangeError(`Money must be a safe integer number of cents, got ${String(cents)}`);
  }
  return { cents };
}

export function add(a: Money, b: Money): Money {
  return money(a.cents + b.cents);
}

export function subtract(a: Money, b: Money): Money {
  return money(a.cents - b.cents);
}
