import type { Clock, SettingsRepository, Transaction, TransactionRepository } from "@checkzy/core";
import { generateHistory, readableSampleTransactions } from "./sample-data";

export type SeedTarget = { readonly transactions: TransactionRepository; readonly settings: SettingsRepository };

/** Settings the developer tools write, so a restart shows the settings table survives too. */
export const DEV_SETTING_KEYS = { dataset: "dev.sampleData", seededAt: "dev.seededAt" } as const;

export type Dataset = "readable" | "history-5y";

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
