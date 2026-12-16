import { merchantKey, type MerchantNormaliser } from "@checkzy/core";
import type { SqliteDriver } from "./driver";

/** Stored for a row with no merchant (a fee part, or no name), so it is not looked at again; null means "not worked out yet". */
export const NO_MERCHANT_KEY = "";

/** Rows per write transaction while filling keys. */
const BACKFILL_CHUNK_SIZE = 500;

export function storedMerchantKey(description: string, merchants: MerchantNormaliser): string {
  return merchantKey(description, merchants) ?? NO_MERCHANT_KEY;
}

/**
 * Works out `merchant_key` for rows saved before it existed (migration 0003 leaves it null).
 * Runs on every open and does nothing once every row has a key. Returns how many rows it filled.
 */
export async function backfillMerchantKeys(driver: SqliteDriver, merchants: MerchantNormaliser): Promise<number> {
  const rows = await driver.query({ sql: "SELECT id, description FROM transactions WHERE merchant_key IS NULL", params: [] });
  for (let start = 0; start < rows.length; start += BACKFILL_CHUNK_SIZE) {
    await driver.runInTransaction(
      rows.slice(start, start + BACKFILL_CHUNK_SIZE).map((row) => ({
        sql: "UPDATE transactions SET merchant_key = ? WHERE id = ?",
        params: [storedMerchantKey(String(row["description"]), merchants), String(row["id"])],
      })),
    );
  }
  return rows.length;
}
