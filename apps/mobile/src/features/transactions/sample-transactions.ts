import type { CategoryId } from "./categories";

/*
 * PLACEHOLDER DATA (CHE-3 only). Obviously fake rows so the app shell's
 * list -> detail -> category sheet -> back flow can be shown before real data exists.
 * Delete this file when transactions come from the database (CHE-6 import, CHE-8 list).
 */

export type SampleTransaction = {
  readonly id: string;
  /** Display label for the day group, e.g. "Wed 11 Dec". */
  readonly day: string;
  readonly time: string;
  readonly merchant: string;
  readonly category: CategoryId | null;
  /** Integer cents; negative is money out. */
  readonly cents: number;
  readonly statementText: string;
};

export const SAMPLE_TRANSACTIONS: readonly SampleTransaction[] = [
  { id: "sample-1", day: "Wed 11 Dec", time: "14:32", merchant: "Sample Grocer", category: "groceries", cents: -34260, statementText: "POS PURCHASE SAMPLE GROCER 0000*0000 11 DEC" },
  { id: "sample-2", day: "Wed 11 Dec", time: "12:05", merchant: "SAMPLE FOOD 0000", category: null, cents: -18800, statementText: "POS PURCHASE SAMPLE FOOD 0000 11 DEC" },
  { id: "sample-3", day: "Wed 11 Dec", time: "00:01", merchant: "Sample account fee", category: "bank-fees", cents: -750, statementText: "MONTHLY ACCOUNT ADMIN FEE (SAMPLE)" },
  { id: "sample-4", day: "Tue 10 Dec", time: "17:48", merchant: "Sample Fuel Stop", category: "transport-fuel", cents: -85000, statementText: "POS PURCHASE SAMPLE FUEL 0000*0000 10 DEC" },
  { id: "sample-5", day: "Tue 10 Dec", time: "06:00", merchant: "Sample Mobile", category: "airtime-data", cents: -39900, statementText: "DEBIT ORDER SAMPLE MOBILE 0000000" },
  { id: "sample-6", day: "Mon 9 Dec", time: "18:20", merchant: "Sample Hypermarket", category: "groceries", cents: -112045, statementText: "POS PURCHASE SAMPLE HYPER 0000*0000 09 DEC" },
  { id: "sample-7", day: "Mon 9 Dec", time: "09:14", merchant: "Sample Power prepaid", category: "electricity", cents: -50000, statementText: "PREPAID ELECTRICITY SAMPLE 0000" },
  { id: "sample-8", day: "Mon 9 Dec", time: "03:00", merchant: "Sample Streaming", category: "subscriptions", cents: -19900, statementText: "RECURRING CARD SAMPLE STREAMING 0000" },
  { id: "sample-9", day: "Mon 9 Dec", time: "00:00", merchant: "Sample Employer salary", category: "income", cents: 1845000, statementText: "SALARY SAMPLE EMPLOYER (PTY) LTD" },
];

export function findSampleTransaction(id: string): SampleTransaction | undefined {
  return SAMPLE_TRANSACTIONS.find((transaction) => transaction.id === id);
}
