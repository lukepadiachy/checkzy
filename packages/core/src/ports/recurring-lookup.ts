/** Which transactions are recurring charges (the "Recurring" badge). Filled by recurring detection (CHE-9). */
export interface RecurringLookup {
  /** The subset of `transactionIds` that are recurring. */
  recurringAmong(transactionIds: readonly string[]): Promise<ReadonlySet<string>>;
}
