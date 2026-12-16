import { isSpending } from "./money-flow";
import { money, type Money } from "./money";
import type { CategoryId, Transaction } from "./transaction";

/** "Where it went" shows this many categories by name; the rest go into "Other". */
export const TOP_CATEGORY_COUNT = 5;

/** The seeded catch-all category; it always joins the "Other" row instead of taking a top spot. */
export const OTHER_CATEGORY = "other";

const PERCENT = 100;

/**
 * Change vs the last cycle, for one category.
 * - `no-history`: the last cycle is not fully imported (e.g. the first statement starts part-way
 *   through it), so there is nothing fair to compare with and no badge shows.
 * - `new`: the last cycle had transactions but nothing in this category ("New" badge).
 * - `unchanged`: the change rounds to 0%.
 * - `up` / `down`: whole percent, rounded half up ("▲ 38%").
 */
export type SpendChange =
  | { readonly kind: "no-history" }
  | { readonly kind: "new" }
  | { readonly kind: "unchanged" }
  | { readonly kind: "up" | "down"; readonly percent: number };

export interface CategorySpend {
  /** null is spending that still needs a category. */
  readonly categoryId: CategoryId | null;
  /** Positive cents. */
  readonly spent: Money;
  readonly change: SpendChange;
}

export interface SpendingBreakdown {
  /** Up to five categories, largest first. */
  readonly top: readonly CategorySpend[];
  /** Everything else (and the "other" category); zero when there is nothing else. */
  readonly other: Money;
  /** top + other: always the cycle's total spending. */
  readonly total: Money;
  /** The largest category's share of the total, whole percent; null with no spending. */
  readonly biggestSharePercent: number | null;
  /** The top category whose spending rose the most (by percent); null when none rose. */
  readonly grewMost: CategorySpend | null;
}

function spentByCategory(transactions: readonly Transaction[]): Map<CategoryId | null, number> {
  const totals = new Map<CategoryId | null, number>();
  for (const row of transactions.filter(isSpending)) {
    totals.set(row.categoryId, (totals.get(row.categoryId) ?? 0) - row.amount.cents);
  }
  return totals;
}

export function spendChange(thisCents: number, lastCents: number, lastCycleHasData: boolean): SpendChange {
  if (!lastCycleHasData) return { kind: "no-history" };
  if (lastCents <= 0) return { kind: "new" };
  const percent = Math.round((Math.abs(thisCents - lastCents) * PERCENT) / lastCents);
  if (percent === 0) return { kind: "unchanged" };
  return { kind: thisCents > lastCents ? "up" : "down", percent };
}

function percentRisen(item: CategorySpend): number {
  return item.change.kind === "up" ? item.change.percent : 0;
}

/**
 * Groups this cycle's spending by category: the five largest by name (ties by category id, so
 * the order is stable), and the rest as "Other", so the rows always add up to total spending.
 */
export function spendingBreakdown(
  thisCycle: readonly Transaction[],
  lastCycle: readonly Transaction[],
  lastCycleComplete = lastCycle.length > 0,
): SpendingBreakdown {
  const now = spentByCategory(thisCycle);
  const before = spentByCategory(lastCycle);
  const lastCycleHasData = lastCycleComplete && lastCycle.length > 0;

  const ranked = [...now.entries()]
    .filter(([categoryId, cents]) => categoryId !== OTHER_CATEGORY && cents > 0)
    .sort(([idA, a], [idB, b]) => b - a || String(idA).localeCompare(String(idB)));
  const top = ranked.slice(0, TOP_CATEGORY_COUNT).map(([categoryId, cents]) => ({
    categoryId,
    spent: money(cents),
    change: spendChange(cents, before.get(categoryId) ?? 0, lastCycleHasData),
  }));

  const totalCents = [...now.values()].reduce((sum, cents) => sum + cents, 0);
  const topCents = top.reduce((sum, item) => sum + item.spent.cents, 0);
  const [largest] = top;
  const grewMost = top.reduce<CategorySpend | null>(
    (best, item) => (percentRisen(item) > (best === null ? 0 : percentRisen(best)) ? item : best),
    null,
  );

  return {
    top,
    other: money(totalCents - topCents),
    total: money(totalCents),
    biggestSharePercent:
      largest === undefined || totalCents <= 0 ? null : Math.round((largest.spent.cents * PERCENT) / totalCents),
    grewMost,
  };
}
