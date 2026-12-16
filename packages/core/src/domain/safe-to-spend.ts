import { money, type Money } from "./money";

const CENTS_PER_RAND = 100;

export interface SafeToSpend {
  /** Income minus spending; negative when more went out than came in. */
  readonly left: Money;
  /** Whole rands a day until payday; zero when nothing is left. */
  readonly perDay: Money;
  /** How far spending is over income (zero when it is not). */
  readonly over: Money;
}

/**
 * Rounding: the per-day amount is rounded DOWN to whole rands, so Checkzy never says you can
 * spend more than you have (R1 287.50 over 9 days is R143.05, shown as R143).
 */
export function safeToSpend(incomeCents: number, spentCents: number, daysLeft: number): SafeToSpend {
  if (!Number.isInteger(daysLeft) || daysLeft < 1) throw new RangeError(`daysLeft must be at least 1, got ${daysLeft}`);
  const leftCents = incomeCents - spentCents;
  const perDayRands = leftCents > 0 ? Math.floor(leftCents / (daysLeft * CENTS_PER_RAND)) : 0;
  return {
    left: money(leftCents),
    perDay: money(perDayRands * CENTS_PER_RAND),
    over: money(Math.max(0, -leftCents)),
  };
}
