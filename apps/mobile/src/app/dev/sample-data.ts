import { money, type CategoryId, type Transaction } from "@checkzy/core";
import { addDays, addYears, toIsoDate } from "./dates";

/*
 * DEV/TEST ONLY. Obviously fake data ("SAMPLE" everywhere, zeroed card numbers) for
 * screenshots and the CHE-4 timing test. Reached only through the developer tools, which
 * a release build does not contain (flags.devTools), and from tests.
 */

type Readable = { id: string; daysAgo: number; description: string; categoryId: CategoryId | null; cents: number };

const READABLE: readonly Readable[] = [
  { id: "sample-1", daysAgo: 0, description: "Sample Grocer", categoryId: "groceries", cents: -34260 },
  { id: "sample-2", daysAgo: 0, description: "SAMPLE FOOD 0000", categoryId: null, cents: -18800 },
  { id: "sample-3", daysAgo: 0, description: "Sample account fee", categoryId: "bank-fees", cents: -750 },
  { id: "sample-4", daysAgo: 1, description: "Sample Fuel Stop", categoryId: "transport-fuel", cents: -85000 },
  { id: "sample-5", daysAgo: 1, description: "Sample Mobile", categoryId: "airtime-data", cents: -39900 },
  { id: "sample-6", daysAgo: 2, description: "Sample Hypermarket", categoryId: "groceries", cents: -112045 },
  { id: "sample-7", daysAgo: 2, description: "Sample Power prepaid", categoryId: "electricity", cents: -50000 },
  { id: "sample-8", daysAgo: 2, description: "Sample Streaming", categoryId: "subscriptions", cents: -19900 },
  { id: "sample-9", daysAgo: 2, description: "Sample Employer salary", categoryId: "income", cents: 1845000 },
];

/** Nine readable rows over the last three days, for screenshots and screen tests. */
export function readableSampleTransactions(today: Date): Transaction[] {
  return READABLE.map(({ id, daysAgo, description, categoryId, cents }) => ({
    id,
    date: toIsoDate(addDays(today, -daysAgo)),
    description,
    amount: money(cents),
    balance: null,
    categoryId,
    categorySource: categoryId === null ? null : "rule",
    statementId: null,
  }));
}

type Merchant = { description: string; categoryId: CategoryId | null; minCents: number; maxCents: number };

const DAILY_MERCHANTS: readonly Merchant[] = [
  { description: "POS PURCHASE SAMPLE GROCER 0000*0000", categoryId: "groceries", minCents: 2_000, maxCents: 90_000 },
  { description: "POS PURCHASE SAMPLE HYPER 0000*0000", categoryId: "groceries", minCents: 20_000, maxCents: 250_000 },
  { description: "POS PURCHASE SAMPLE FOOD 0000", categoryId: "takeaways", minCents: 4_000, maxCents: 35_000 },
  { description: "POS PURCHASE SAMPLE FUEL 0000*0000", categoryId: "transport-fuel", minCents: 20_000, maxCents: 120_000 },
  { description: "SAMPLE AIRTIME PURCHASE 0000000", categoryId: "airtime-data", minCents: 1_000, maxCents: 15_000 },
  { description: "PREPAID ELECTRICITY SAMPLE 0000", categoryId: "electricity", minCents: 20_000, maxCents: 80_000 },
  { description: "POS PURCHASE SAMPLE PHARMACY 0000", categoryId: "medical-health", minCents: 5_000, maxCents: 60_000 },
  { description: "POS PURCHASE SAMPLE CLOTHING 0000", categoryId: "shopping", minCents: 10_000, maxCents: 150_000 },
  { description: "POS PURCHASE SAMPLE CINEMA 0000", categoryId: "entertainment", minCents: 8_000, maxCents: 40_000 },
  { description: "SAMPLE IMMEDIATE PAYMENT 0000", categoryId: "transfers", minCents: 5_000, maxCents: 200_000 },
  { description: "POS PURCHASE SAMPLE UNKNOWN 0000", categoryId: null, minCents: 1_000, maxCents: 50_000 },
];

type Monthly = { dayOfMonth: number; description: string; categoryId: CategoryId; cents: number };

const MONTHLY: readonly Monthly[] = [
  { dayOfMonth: 1, description: "DEBIT ORDER SAMPLE RENT 0000000", categoryId: "rent-home", cents: -650_000 },
  { dayOfMonth: 1, description: "DEBIT ORDER SAMPLE INSURANCE 0000000", categoryId: "insurance", cents: -45_000 },
  { dayOfMonth: 3, description: "DEBIT ORDER SAMPLE MOBILE 0000000", categoryId: "airtime-data", cents: -39_900 },
  { dayOfMonth: 5, description: "RECURRING CARD SAMPLE STREAMING 0000", categoryId: "subscriptions", cents: -19_900 },
  { dayOfMonth: 25, description: "SALARY SAMPLE EMPLOYER (PTY) LTD", categoryId: "income", cents: 1_845_000 },
  { dayOfMonth: 26, description: "SAMPLE SAVINGS TRANSFER 0000", categoryId: "savings", cents: -100_000 },
  { dayOfMonth: 28, description: "MONTHLY ACCOUNT ADMIN FEE (SAMPLE)", categoryId: "bank-fees", cents: -750 },
];

/** Small deterministic PRNG (mulberry32), so the same seed always gives the same history. */
function seededRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4_294_967_296;
  };
}

export type HistoryOptions = { today: Date; years: number; seed?: number };

/**
 * About 5 000 rows a year: 10 to 17 card purchases a day plus monthly debit orders, salary
 * and fees, with a running balance. Five years is about 25 000 rows (the CHE-4 timing test).
 */
export function generateHistory({ today, years, seed = 2026 }: HistoryOptions): Transaction[] {
  const random = seededRandom(seed);
  const pick = <T,>(items: readonly T[]): T => items[Math.floor(random() * items.length)] as T;
  const transactions: Transaction[] = [];
  let balanceCents = 500_000;
  let sequence = 0;

  const push = (date: string, description: string, categoryId: CategoryId | null, cents: number) => {
    balanceCents += cents;
    sequence += 1;
    transactions.push({
      id: `dev-${String(sequence).padStart(6, "0")}`,
      date,
      description,
      amount: money(cents),
      balance: money(balanceCents),
      categoryId,
      categorySource: categoryId === null ? null : "rule",
      statementId: null,
    });
  };

  for (let day = addYears(today, -years); day <= today; day = addDays(day, 1)) {
    const date = toIsoDate(day);
    for (const monthly of MONTHLY) {
      if (day.getDate() === monthly.dayOfMonth) push(date, monthly.description, monthly.categoryId, monthly.cents);
    }
    const purchases = 10 + Math.floor(random() * 8);
    for (let n = 0; n < purchases; n += 1) {
      const merchant = pick(DAILY_MERCHANTS);
      const cents = merchant.minCents + Math.floor(random() * (merchant.maxCents - merchant.minCents));
      push(date, merchant.description, merchant.categoryId, -cents);
    }
  }
  return transactions;
}
