import type { Money } from "../domain/money";
import type { CategoryId, IsoDate, Transaction } from "../domain/transaction";

/** Position in the newest-first list: the last row of the previous page. */
export interface TransactionCursor {
  readonly date: IsoDate;
  readonly id: string;
}

export interface TransactionPage {
  readonly items: readonly Transaction[];
  /** Pass as `after` to get the next page; null on the last page. */
  readonly nextCursor: TransactionCursor | null;
}

export interface TransactionListOptions {
  readonly limit: number;
  readonly after: TransactionCursor | null;
  /** Only rows that still need a category ("Needs a category"). */
  readonly uncategorisedOnly?: boolean;
}

export interface CategoryTotal {
  /** null groups the transactions that still need a category. */
  readonly categoryId: CategoryId | null;
  /** Net total (negative is money out). */
  readonly total: Money;
  readonly count: number;
}

/** What the Home screen shows for a period (a payday cycle or a month). */
export interface PeriodSummary {
  readonly moneyIn: Money;
  /** Zero or negative. */
  readonly moneyOut: Money;
  readonly byCategory: readonly CategoryTotal[];
}

export interface TransactionRepository {
  /** Upserts atomically; an existing row keeps its category and statement (a re-import never undoes the user's choice). */
  saveAll(transactions: readonly Transaction[]): Promise<void>;
  /** Which of these ids are already stored. */
  findExistingIds(ids: readonly string[]): Promise<ReadonlySet<string>>;
  /** Transactions dated from `from` to `to`, both inclusive, oldest first. */
  listBetween(from: IsoDate, to: IsoDate): Promise<readonly Transaction[]>;
  /** One page of the full history, newest first. `after: null` starts at the newest. */
  listNewestFirst(options: TransactionListOptions): Promise<TransactionPage>;
  findById(id: string): Promise<Transaction | null>;
  /** Sets (or clears, with null) a transaction's category. Rejects an unknown category id. */
  setCategory(id: string, categoryId: CategoryId | null): Promise<void>;
  /** Money in, money out and per-category totals from `from` to `to`, both inclusive. */
  summarise(from: IsoDate, to: IsoDate): Promise<PeriodSummary>;
  count(): Promise<number>;
  /** Removes every transaction ("Delete all my data", and the dev reseed). */
  deleteAll(): Promise<void>;
}
