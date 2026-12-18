import { accountIdOf } from "../domain/account";
import { feeCents, incomeCents, spentCents } from "../domain/money-flow";
import { money, type Money } from "../domain/money";
import { cycleFor, daysToPayday, previousCycle, type PaydayCycle, type PaydayRule } from "../domain/payday";
import { safeToSpend, type SafeToSpend } from "../domain/safe-to-spend";
import { spendingBreakdown, type SpendingBreakdown } from "../domain/spending-breakdown";
import { staleAccounts, type StaleAccount } from "../domain/statement-freshness";
import { topMerchants, type MerchantSpend } from "../domain/top-merchants";
import type { IsoDate, Transaction } from "../domain/transaction";
import type { MerchantNormaliser } from "../ports/merchant-normaliser";
import type { OwnTransferLookup } from "../ports/own-transfers";
import type { RecurringSummary, RecurringSummarySource } from "../ports/recurring-summary-source";
import type { StatementRepository } from "../ports/statement-repository";
import type { TransactionRepository } from "../ports/transaction-repository";

/** The fees card totals this cycle and the two before it ("the last 3 months"). */
export const FEE_HISTORY_CYCLES = 3;

export interface FeeTotals {
  /** Positive cents. */
  readonly thisCycle: Money;
  readonly lastThreeCycles: Money;
}

export interface CycleFees extends FeeTotals {
  /** Each bank's share, in import order; empty until statements from two banks are imported. */
  readonly byBank: readonly (FeeTotals & { readonly bankId: string })[];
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
  /** Accounts whose newest statement ends more than a day before today (CHE-14); empty when all are recent. */
  readonly staleAccounts: readonly StaleAccount[];
}

/** Home before the first import is "empty"; after it, always a summary (even of a quiet cycle). */
export type HomeSummary = { readonly kind: "empty" } | { readonly kind: "ready"; readonly summary: CycleSummary };

export interface ComputeCycleSummaryDeps {
  readonly transactions: Pick<TransactionRepository, "count" | "listBetween">;
  readonly merchants: MerchantNormaliser;
  readonly recurring: RecurringSummarySource;
  readonly statements: Pick<StatementRepository, "list">;
  readonly ownTransfers: OwnTransferLookup;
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

function feeTotals(thisCycle: readonly Transaction[], lastThree: readonly Transaction[]): FeeTotals {
  return { thisCycle: money(feeCents(thisCycle)), lastThreeCycles: money(feeCents(lastThree)) };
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
  const [allRows, recurring, statements, ownTransfers] = await Promise.all([
    deps.transactions.listBetween(oldest.start, cycle.end),
    deps.recurring.summarise(),
    deps.statements.list(),
    deps.ownTransfers.find(),
  ]);
  const accountByStatement = new Map(statements.map((statement) => [statement.id, accountIdOf(statement)]));
  const bankByStatement = new Map(statements.map((statement) => [statement.id, statement.bankId]));
  const accountOf = (row: Transaction) => (row.statementId === null ? undefined : accountByStatement.get(row.statementId));
  const bankOf = (row: Transaction) => (row.statementId === null ? undefined : bankByStatement.get(row.statementId));
  // Money moved between the user's own accounts is neither spending nor income.
  const rows = allRows.filter((row) => !ownTransfers.has(row.id));
  const thisCycle = within(rows, cycle);
  const previous = cycles[1] ?? cycle;
  const lastCycle = within(rows, previous);
  // A partly imported last cycle would skew every "vs last cycle" badge; history must start before it.
  // That goes for each account: a bank whose first statement is this cycle's would make everything look "up".
  const accountsWithHistory = new Set(allRows.filter((row) => row.date < previous.start).map(accountOf));
  const lastCycleComplete = accountsWithHistory.size > 0 && thisCycle.every((row) => accountsWithHistory.has(accountOf(row)));
  const banks = [...new Set([...statements].sort((a, b) => a.importedAt.localeCompare(b.importedAt)).map(({ bankId }) => bankId))];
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
      fees: {
        ...feeTotals(thisCycle, rows),
        byBank:
          banks.length < 2
            ? []
            : banks.map((bankId) => ({
                bankId,
                ...feeTotals(
                  thisCycle.filter((row) => bankOf(row) === bankId),
                  rows.filter((row) => bankOf(row) === bankId),
                ),
              })),
      },
      recurring: recurring !== null && recurring.count > 0 ? recurring : null,
      staleAccounts: staleAccounts(statements, today, oldest.start),
    },
  };
}
