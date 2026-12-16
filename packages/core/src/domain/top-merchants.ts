import { isSpending } from "./money-flow";
import { money, type Money } from "./money";
import type { Transaction } from "./transaction";

/** "Top merchants" shows this many. */
export const TOP_MERCHANT_COUNT = 5;

export interface MerchantSpend {
  /** Display name, e.g. "Checkers" from "Card Purchase: Checkers Hyper Rosebank (Card 1234)". */
  readonly name: string;
  /** Positive cents. */
  readonly spent: Money;
  /** How many times the user paid this merchant in the cycle. */
  readonly payments: number;
}

/** The biggest merchants by amount spent, largest first (ties by name); empty names are skipped. */
export function topMerchants(
  transactions: readonly Transaction[],
  merchantName: (description: string) => string,
  limit = TOP_MERCHANT_COUNT,
): MerchantSpend[] {
  const byName = new Map<string, { cents: number; payments: number }>();
  for (const row of transactions.filter(isSpending)) {
    const name = merchantName(row.description);
    if (name === "") continue;
    const entry = byName.get(name) ?? { cents: 0, payments: 0 };
    byName.set(name, { cents: entry.cents - row.amount.cents, payments: entry.payments + 1 });
  }
  return [...byName.entries()]
    .sort(([nameA, a], [nameB, b]) => b.cents - a.cents || nameA.localeCompare(nameB))
    .slice(0, limit)
    .map(([name, { cents, payments }]) => ({ name, spent: money(cents), payments }));
}
