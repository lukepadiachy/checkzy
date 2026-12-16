import type { RecurringSummarySource } from "@checkzy/core";

/** Recurring detection arrives in CHE-9; until then nothing is found, so the Home callout stays hidden. */
export const noRecurringYet: RecurringSummarySource = { summarise: () => Promise.resolve(null) };
