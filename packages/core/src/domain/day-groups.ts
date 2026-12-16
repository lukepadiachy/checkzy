import { money, type Money } from "./money";
import type { IsoDate, Transaction } from "./transaction";

export interface DayTotal {
  readonly date: IsoDate;
  /** Net total of the day's transactions that match the list's filter (negative is money out). */
  readonly total: Money;
}

/** One line of the flat (virtualised) Transactions list: a day heading, then that day's rows. */
export type TransactionListItem =
  | { readonly kind: "day"; readonly date: IsoDate; readonly total: Money }
  | {
      readonly kind: "transaction";
      readonly transaction: Transaction;
      /** First and last row of its day, so the rows of one day draw as one card. */
      readonly firstOfDay: boolean;
      readonly lastOfDay: boolean;
    };

/**
 * Groups newest-first transactions by day. A day's total comes from `dayTotals` (the whole
 * day, even when only part of it is loaded yet); without one it is the sum of the loaded rows.
 */
export function groupByDay(
  transactions: readonly Transaction[],
  dayTotals: ReadonlyMap<IsoDate, Money> = new Map(),
): TransactionListItem[] {
  const days: { date: IsoDate; rows: Transaction[] }[] = [];
  for (const transaction of transactions) {
    const last = days.at(-1);
    if (last?.date === transaction.date) last.rows.push(transaction);
    else days.push({ date: transaction.date, rows: [transaction] });
  }
  return days.flatMap(({ date, rows }) => [
    { kind: "day" as const, date, total: dayTotals.get(date) ?? money(rows.reduce((sum, row) => sum + row.amount.cents, 0)) },
    ...rows.map((transaction, index) => ({
      kind: "transaction" as const,
      transaction,
      firstOfDay: index === 0,
      lastOfDay: index === rows.length - 1,
    })),
  ]);
}
