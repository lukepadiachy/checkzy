import type { Money } from "./money";

/** ISO calendar date, e.g. "2026-11-25". Statements have no time zone, so neither do we. */
export type IsoDate = string;

export type CategoryId = string;

/** A row as read from a statement, before categorisation or storage. */
export interface RawTransaction {
  readonly date: IsoDate;
  readonly description: string;
  readonly amount: Money;
  readonly balance: Money | null;
}

export interface Transaction extends RawTransaction {
  readonly id: string;
  readonly categoryId: CategoryId | null;
  /** The imported statement this row came from; null for rows not tied to a statement. */
  readonly statementId: string | null;
}
