import type { Money } from "../domain/money";

/** Debit orders and subscriptions found in the history (the Home callout). */
export interface RecurringSummary {
  /** Active recurring charges. */
  readonly count: number;
  /** Their total per month, as positive cents. */
  readonly monthlyTotal: Money;
  /** What they cost a year (07 Import result: "That's R26 567.76 a year"). */
  readonly yearlyTotal: Money;
  readonly wentUp: number;
  readonly possibleDuplicates: number;
  readonly newCount: number;
}

/** Implemented by the subscription hunter (CHE-9). */
export interface RecurringSummarySource {
  /** null when nothing recurring has been found. */
  summarise(): Promise<RecurringSummary | null>;
}
