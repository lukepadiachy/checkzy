import { feeCents, incomeCents, spentCents } from "../domain/money-flow";
import { money, type Money } from "../domain/money";
import { cycleFor, daysToPayday, previousCycle, type PaydayCycle, type PaydayRule } from "../domain/payday";
import { safeToSpend, type SafeToSpend } from "../domain/safe-to-spend";
import { spendingBreakdown, type SpendingBreakdown } from "../domain/spending-breakdown";
import { staleStatementEnd } from "../domain/statement-freshness";
import { topMerchants, type MerchantSpend } from "../domain/top-merchants";
import type { IsoDate, Transaction } from "../domain/transaction";
import type { MerchantNormaliser } from "../ports/merchant-normaliser";
import type { RecurringSummary, RecurringSummarySource } from "../ports/recurring-summary-source";
import type { StatementRepository } from "../ports/statement-repository";
import type { TransactionRepository } from "../ports/transaction-repository";

/** The fees card totals this cycle and the two before it ("the last 3 months"). */
export const FEE_HISTORY_CYCLES = 3;

export interface CycleFees {
  /** Positive cents. */
  readonly thisCycle: Money;
  readonly lastThreeCycles: Money;
}

export interface CycleSummary {
  readonly cycle: PaydayCycle;
  readonly today: IsoDate;
  readonly daysToPayday: number;
  /** Positive cents. */
  readonly income: Money;
  /** Positive cents; fees excluded (they have their own card). */
  readonly spending: Money;
  readonly safeToSpend: SafeToSpend;
  readonly breakdown: SpendingBreakdown;
  readonly merchants: readonly MerchantSpend[];
  readonly fees: CycleFees;
  /** null until recurring charges are found (CHE-9). */
  readonly recurring: RecurringSummary | null;
  /** The newest statement's last day when it ends more than a day before today (CHE-14); null when recent or no statement. */
  readonly staleStatementEnd: IsoDate | null;
}

/** Home before the first import is "empty"; after it, always a summary (even of a quiet cycle). */
export type HomeSummary = { readonly kind: "empty" } | { readonly kind: "ready"; readonly summary: CycleSummary };

export interface ComputeCycleSummaryDeps {
  readonly transactions: Pick<TransactionRepository, "count" | "listBetween">;
  readonly merchants: MerchantNormaliser;
  readonly recurring: RecurringSummarySource;
  readonly statements: Pick<StatementRepository, "list">;
}

function within(rows: readonly Transaction[], cycle: PaydayCycle): Transaction[] {
  return rows.filter((row) => row.date >= cycle.start && row.date <= cycle.end);
}

/** The cycle `today` is in, the one before (for "change vs last cycle") and the one before that (fees). */
function cyclesBack(rule: PaydayRule, current: PaydayCycle, count: number): PaydayCycle[] {
  const cycles = [current];
  for (let index = 1; index < count; index += 1) {
    const latest = cycles[cycles.length - 1] ?? current;
    cycles.push(previousCycle(rule, latest));
  }
  return cycles;
}

/** ComputeCycleSummary: everything Home shows for the payday cycle `today` falls in. */
export async function computeCycleSummary(
  deps: ComputeCycleSummaryDeps,
  rule: PaydayRule,
  today: IsoDate,
): Promise<HomeSummary> {
  if ((await deps.transactions.count()) === 0) return { kind: "empty" };

  const cycle = cycleFor(rule, today);
  const cycles = cyclesBack(rule, cycle, FEE_HISTORY_CYCLES);
  const oldest = cycles[cycles.length - 1] ?? cycle;
  const [rows, recurring, statements] = await Promise.all([
    deps.transactions.listBetween(oldest.start, cycle.end),
    deps.recurring.summarise(),
    deps.statements.list(),
  ]);
  const thisCycle = within(rows, cycle);
  const previous = cycles[1] ?? cycle;
  const lastCycle = within(rows, previous);
  // A partly imported last cycle would skew every "vs last cycle" badge; history must start before it.
  const lastCycleComplete = rows.some((row) => row.date < previous.start);
  const income = incomeCents(thisCycle);
  const spending = spentCents(thisCycle);
  const days = daysToPayday(cycle, today);

  return {
    kind: "ready",
    summary: {
      cycle,
      today,
      daysToPayday: days,
      income: money(income),
      spending: money(spending),
      safeToSpend: safeToSpend(income, spending, days),
      breakdown: spendingBreakdown(thisCycle, lastCycle, lastCycleComplete),
      merchants: topMerchants(thisCycle, (description) => deps.merchants.merchantName(description)),
      fees: { thisCycle: money(feeCents(thisCycle)), lastThreeCycles: money(feeCents(rows)) },
      recurring: recurring !== null && recurring.count > 0 ? recurring : null,
      staleStatementEnd: staleStatementEnd(statements, today),
    },
  };
}
