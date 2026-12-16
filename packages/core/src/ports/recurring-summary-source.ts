import type { Money } from "../domain/money";

/** Debit orders and subscriptions found in the history (the Home callout). */
export interface RecurringSummary {
  /** Active recurring charges. */
  readonly count: number;
  /** Their total per month, as positive cents. */
  readonly monthlyTotal: Money;
  readonly wentUp: number;
  readonly possibleDuplicates: number;
  readonly newCount: number;
}

/** Filled by recurring detection (CHE-9); until then the adapter finds nothing. */
export interface RecurringSummarySource {
  /** null when nothing recurring has been found. */
  summarise(): Promise<RecurringSummary | null>;
}
