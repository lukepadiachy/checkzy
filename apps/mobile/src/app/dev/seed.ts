import {
  localIsoDate,
  type Clock,
  type PaydayRule,
  type SettingsRepository,
  type StatementRepository,
  type SubscriptionStateRepository,
  type Transaction,
  type TransactionRepository,
} from "@checkzy/core";
import { homeSampleTransactions } from "./home-sample";
import { statementEndingToday } from "./statement-sample";
import { SUBSCRIPTIONS_SAMPLE_STATES, subscriptionsSampleTransactions } from "./subscriptions-sample";
import { generateHistory, readableSampleTransactions } from "./sample-data";
import { longListTransactions, transactionsSampleTransactions } from "./transactions-sample";

export type SeedTarget = { readonly transactions: TransactionRepository; readonly settings: SettingsRepository };

/** Settings the developer tools write, so a restart shows the settings table survives too. */
export const DEV_SETTING_KEYS = { dataset: "dev.sampleData", seededAt: "dev.seededAt" } as const;

export type Dataset = "readable" | "history-5y" | "home" | "home-over-budget" | "transactions" | "long-list-5k" | "subscriptions" | "statement-today";

/** Rows per saveAll call: keeps each bridge message a few hundred KB. */
export const SEED_BATCH_SIZE = 5_000;

async function replaceAll(
  target: SeedTarget,
  rows: readonly Transaction[],
  dataset: Dataset,
  clock: Clock,
  onProgress?: (saved: number, total: number) => void,
): Promise<number> {
  await target.transactions.deleteAll();
  for (let start = 0; start < rows.length; start += SEED_BATCH_SIZE) {
    await target.transactions.saveAll(rows.slice(start, start + SEED_BATCH_SIZE));
    onProgress?.(Math.min(start + SEED_BATCH_SIZE, rows.length), rows.length);
  }
  await target.settings.set(DEV_SETTING_KEYS.dataset, dataset);
  await target.settings.set(DEV_SETTING_KEYS.seededAt, clock.now().toISOString());
  return rows.length;
}

/** Replaces every transaction with nine readable sample rows. Returns the row count. */
export function loadReadableSample(target: SeedTarget, clock: Clock): Promise<number> {
  return replaceAll(target, readableSampleTransactions(clock.now()), "readable", clock);
}

/** Replaces every transaction with five years (about 25 000 rows) of fake history. */
export function loadFiveYearHistory(
  target: SeedTarget,
  clock: Clock,
  onProgress?: (saved: number, total: number) => void,
): Promise<number> {
  return replaceAll(target, generateHistory({ today: clock.now(), years: 5 }), "history-5y", clock, onProgress);
}

/** Replaces every transaction with three cycles of synthetic history for 09 Home (CHE-7). */
export function loadHomeSample(target: SeedTarget, clock: Clock, rule: PaydayRule, overBudget = false): Promise<number> {
  const rows = homeSampleTransactions({ rule, today: localIsoDate(clock.now()), overBudget });
  return replaceAll(target, rows, overBudget ? "home-over-budget" : "home", clock);
}

/** Replaces every transaction with the CHE-8 rows (seven Kwikspar purchases, three to categorise). */
export function loadTransactionsSample(target: SeedTarget, clock: Clock): Promise<number> {
  return replaceAll(target, transactionsSampleTransactions(clock.now()), "transactions", clock);
}

/** Replaces every transaction with exactly 5 000 synthetic rows (the long-list scroll check). */
export function loadLongList(target: SeedTarget, clock: Clock): Promise<number> {
  return replaceAll(target, longListTransactions(clock.now()), "long-list-5k", clock);
}

/** Replaces every transaction and subscription choice with six months of CHE-9 sample history (the ticket's examples). */
export async function loadSubscriptionsSample(
  target: SeedTarget & { readonly subscriptionStates: SubscriptionStateRepository },
  clock: Clock,
  rule: PaydayRule,
): Promise<number> {
  const count = await replaceAll(target, subscriptionsSampleTransactions(localIsoDate(clock.now()), rule), "subscriptions", clock);
  await target.subscriptionStates.deleteAll();
  for (const state of SUBSCRIPTIONS_SAMPLE_STATES) await target.subscriptionStates.save(state);
  return count;
}

/** Adds (keeps everything else) a synthetic statement ending today, as if a newer one was imported (CHE-14). */
export async function loadStatementEndingToday(
  target: SeedTarget & { readonly statements: StatementRepository },
  clock: Clock,
): Promise<number> {
  const now = clock.now();
  const { statement, transactions } = statementEndingToday(localIsoDate(now), now);
  await target.statements.saveImport(statement, transactions);
  await target.settings.set(DEV_SETTING_KEYS.dataset, "statement-today");
  await target.settings.set(DEV_SETTING_KEYS.seededAt, now.toISOString());
  return transactions.length;
}
