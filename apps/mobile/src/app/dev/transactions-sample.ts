import { money, type CategoryId, type Transaction } from "@checkzy/core";
import { addDays, toIsoDate } from "./dates";
import { generateHistory } from "./sample-data";

/*
 * DEV/TEST ONLY. Synthetic rows for 11-13 (CHE-8): seven Kwikspar purchases ("apply to all"),
 * three that need a category, and the -R342.60 row the search criteria use. Descriptions are
 * invented in Capitec's style with zeroed card numbers.
 */

const KWIKSPAR = "POS PURCHASE KWIKSPAR SAMPLE 0000*0000";

type Row = { daysAgo: number; description: string; categoryId: CategoryId | null; cents: number };

const ROWS: readonly Row[] = [
  { daysAgo: 0, description: KWIKSPAR, categoryId: "groceries", cents: -34_260 },
  { daysAgo: 0, description: "POS PURCHASE SAMPLE FOOD STALL 0000", categoryId: null, cents: -18_800 },
  { daysAgo: 0, description: "MONTHLY ACCOUNT ADMIN FEE (SAMPLE)", categoryId: "bank-fees", cents: -750 },
  { daysAgo: 1, description: "POS PURCHASE ENGEN SAMPLE 0000*0000", categoryId: "transport-fuel", cents: -85_000 },
  { daysAgo: 1, description: "DEBIT ORDER SAMPLE MOBILE 0000000", categoryId: "airtime-data", cents: -39_900 },
  { daysAgo: 1, description: KWIKSPAR, categoryId: "groceries", cents: -12_550 },
  { daysAgo: 2, description: "POS PURCHASE SAMPLE HYPER 0000*0000", categoryId: "groceries", cents: -112_045 },
  { daysAgo: 2, description: "PREPAID ELECTRICITY SAMPLE 0000", categoryId: "electricity", cents: -50_000 },
  { daysAgo: 2, description: "RECURRING CARD SAMPLE STREAMING 0000", categoryId: "subscriptions", cents: -19_900 },
  { daysAgo: 3, description: KWIKSPAR, categoryId: "groceries", cents: -8_999 },
  { daysAgo: 4, description: "SAMPLE IMMEDIATE PAYMENT 0000", categoryId: null, cents: -150_000 },
  { daysAgo: 5, description: KWIKSPAR, categoryId: "groceries", cents: -27_430 },
  { daysAgo: 6, description: "SALARY SAMPLE EMPLOYER (PTY) LTD", categoryId: "income", cents: 1_845_000 },
  { daysAgo: 7, description: KWIKSPAR, categoryId: "groceries", cents: -4_599 },
  { daysAgo: 8, description: "POS PURCHASE SAMPLE MARKET STALL 0000", categoryId: null, cents: -6_500 },
  { daysAgo: 9, description: KWIKSPAR, categoryId: "groceries", cents: -15_675 },
  { daysAgo: 10, description: KWIKSPAR, categoryId: "groceries", cents: -21_010 },
];

/** Seventeen readable rows over the last eleven days. */
export function transactionsSampleTransactions(today: Date): Transaction[] {
  return ROWS.map(({ daysAgo, description, categoryId, cents }, index) => ({
    id: `txs-${String(index + 1).padStart(2, "0")}`,
    date: toIsoDate(addDays(today, -daysAgo)),
    description,
    amount: money(cents),
    balance: null,
    categoryId,
    categorySource: categoryId === null ? null : "rule",
    statementId: null,
  }));
}

/** Exactly this many rows for the long-list check (11 Transactions scrolls 5 000 rows smoothly). */
export const LONG_LIST_ROWS = 5_000;

/** The newest 5 000 rows of the synthetic history (a little over a year). */
export function longListTransactions(today: Date): Transaction[] {
  return generateHistory({ today, years: 2 }).slice(-LONG_LIST_ROWS);
}
