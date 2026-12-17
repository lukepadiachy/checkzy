import { addDays, money, type IsoDate, type Statement, type Transaction } from "@checkzy/core";

/*
 * DEV/TEST ONLY (CHE-14). A synthetic statement for the last week, ending `today`, with a few
 * invented rows: shows Home's old-statement hint going away without importing a real PDF.
 */

/** How many days before `today` the sample statement starts. */
const SAMPLE_STATEMENT_DAYS = 6;

const ROWS = [
  { daysAgo: 6, description: "Card Purchase: Sample Corner Grocer (Card 0000)", categoryId: "groceries", cents: -24_550 },
  { daysAgo: 3, description: "Card Purchase: Sample Coffee Shop (Card 0000)", categoryId: "takeaways", cents: -4_800 },
  { daysAgo: 0, description: "Card Purchase: Sample Fuel Station (Card 0000)", categoryId: "transport-fuel", cents: -60_000 },
] as const;

export type SampleStatement = { readonly statement: Statement; readonly transactions: readonly Transaction[] };

/** One statement from six days ago to `today`, imported at `now`; same ids each day, so loading it twice replaces it. */
export function statementEndingToday(today: IsoDate, now: Date): SampleStatement {
  const id = `dev-statement-${today}`;
  const transactions: Transaction[] = ROWS.map((row, index) => ({
    id: `${id}-${String(index).padStart(2, "0")}`,
    date: addDays(today, -row.daysAgo),
    description: row.description,
    amount: money(row.cents),
    balance: null,
    categoryId: row.categoryId,
    categorySource: "rule",
    statementId: id,
  }));
  const statement: Statement = {
    id,
    bankId: "capitec",
    periodStart: addDays(today, -SAMPLE_STATEMENT_DAYS),
    periodEnd: today,
    importedAt: now.toISOString(),
    accountRef: null,
    fileSha256: null,
    transactionCount: transactions.length,
  };
  return { statement, transactions };
}
