import {
  addDays as addIsoDays,
  cycleFor,
  detectRecurring,
  LOOKBACK_DAYS,
  type ChargeHistory,
  type PaydayRule,
  type TransactionRepository,
} from "@checkzy/core";
import { addYears, startOfMonth, toIsoDate } from "./dates";

export type QueryTiming = {
  readonly name: string;
  /** First run (cold page cache in SQLite, nothing cached in the WebView). */
  readonly firstMs: number;
  readonly medianMs: number;
  readonly rows: number;
};

export const RUNS_PER_QUERY = 5;

function median(values: readonly number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.floor(sorted.length / 2)] ?? 0;
}

/** Sorts after every real id, so a cursor on a date includes that whole day. */
const END_OF_DAY_ID = "￿";

/**
 * Times the reads behind Home (period summaries, the month's rows) and Transactions (newest
 * page, deep pages, detail) through the real repository, end to end over the plugin bridge.
 */
export async function runQueryTimings(
  transactions: TransactionRepository,
  today: Date,
  now: () => number = () => performance.now(),
): Promise<QueryTiming[]> {
  const todayIso = toIsoDate(today);
  const monthStart = toIsoDate(startOfMonth(today));
  const oneYearAgo = toIsoDate(addYears(today, -1));
  const fourYearsAgo = toIsoDate(addYears(today, -4));
  const newest = await transactions.listNewestFirst({ limit: 1, after: null });
  const someId = newest.items[0]?.id ?? "none";

  const queries: readonly { name: string; run: () => Promise<number> }[] = [
    {
      name: "Transactions: newest 50",
      run: async () => (await transactions.listNewestFirst({ limit: 50, after: null })).items.length,
    },
    {
      name: "Transactions: 50 from 1 year back",
      run: async () =>
        (await transactions.listNewestFirst({ limit: 50, after: { date: oneYearAgo, id: END_OF_DAY_ID } })).items.length,
    },
    {
      name: "Transactions: 50 from 4 years back",
      run: async () =>
        (await transactions.listNewestFirst({ limit: 50, after: { date: fourYearsAgo, id: END_OF_DAY_ID } })).items
          .length,
    },
    { name: "Transaction detail: by id", run: async () => ((await transactions.findById(someId)) ? 1 : 0) },
    {
      name: "Home: this month summary",
      run: async () => (await transactions.summarise(monthStart, todayIso)).byCategory.length,
    },
    {
      name: "Home: last 12 months summary",
      run: async () => (await transactions.summarise(oneYearAgo, todayIso)).byCategory.length,
    },
    { name: "Home: this month's rows", run: async () => (await transactions.listBetween(monthStart, todayIso)).length },
    { name: "Count all rows", run: () => transactions.count() },
  ];

  const results: QueryTiming[] = [];
  for (const query of queries) {
    const durations: number[] = [];
    let rows = 0;
    for (let run = 0; run < RUNS_PER_QUERY; run += 1) {
      const started = now();
      rows = await query.run();
      durations.push(now() - started);
    }
    results.push({ name: query.name, firstMs: durations[0] ?? 0, medianMs: median(durations), rows });
  }
  return results;
}

export function formatTiming({ name, firstMs, medianMs, rows }: QueryTiming): string {
  return `${name}: first ${firstMs.toFixed(1)} ms, median ${medianMs.toFixed(1)} ms (${rows} rows)`;
}

/** Times recurring detection as the phone runs it: reading the money-out rows over the bridge, then DetectRecurring in the WebView. */
export async function runDetectionTimings(
  history: ChargeHistory,
  today: Date,
  rule: PaydayRule,
  now: () => number = () => performance.now(),
): Promise<QueryTiming[]> {
  const todayIso = toIsoDate(today);
  const from = addIsoDays(todayIso, -LOOKBACK_DAYS);
  const loads: number[] = [];
  const detects: number[] = [];
  let charges: Awaited<ReturnType<ChargeHistory["chargesSince"]>> = [];
  let series = 0;
  for (let run = 0; run < RUNS_PER_QUERY; run += 1) {
    const started = now();
    charges = await history.chargesSince(from);
    loads.push(now() - started);
    const detectStarted = now();
    series = detectRecurring(charges, { today: todayIso, cycle: cycleFor(rule, todayIso) }).length;
    detects.push(now() - detectStarted);
  }
  return [
    { name: "Subscriptions: read money-out rows", firstMs: loads[0] ?? 0, medianMs: median(loads), rows: charges.length },
    { name: "Subscriptions: DetectRecurring", firstMs: detects[0] ?? 0, medianMs: median(detects), rows: series },
  ];
}
