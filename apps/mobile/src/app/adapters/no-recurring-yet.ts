import type { RecurringLookup, RecurringSummarySource } from "@checkzy/core";

/** Recurring detection arrives in CHE-9; until then nothing is found, so the Home callout stays hidden. */
export const noRecurringYet: RecurringSummarySource = { summarise: () => Promise.resolve(null) };

/** Same for the Transactions list: no row is recurring yet, so no "Recurring" badge shows (CHE-9). */
export const noRecurringTransactionsYet: RecurringLookup = { recurringAmong: () => Promise.resolve(new Set()) };
