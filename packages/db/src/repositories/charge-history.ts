import { BANK_FEES_CATEGORY, money, type ChargeHistory } from "@checkzy/core";
import { and, asc, gte, isNull, lt, ne, notInArray, or, sql } from "drizzle-orm";
import { NO_MERCHANT_KEY } from "../merchant-keys";
import type { CheckzyDatabase } from "../proxy";
import { transactions } from "../schema";

/** Categories that repeat but are never subscriptions: bank fees and money to the user's own accounts or people. */
const NOT_RECURRING = [BANK_FEES_CATEGORY, "transfers"];

export function createChargeHistory(getDb: () => Promise<CheckzyDatabase>): ChargeHistory {
  return {
    async chargesSince(from) {
      const db = await getDb();
      const rows = await db
        .select({
          id: transactions.id,
          date: transactions.date,
          description: transactions.description,
          amountCents: transactions.amountCents,
          categoryId: transactions.categoryId,
          merchantKey: transactions.merchantKey,
        })
        .from(transactions)
        .where(
          and(
            gte(transactions.date, from),
            lt(transactions.amountCents, 0),
            ne(transactions.merchantKey, NO_MERCHANT_KEY),
            or(isNull(transactions.categoryId), notInArray(transactions.categoryId, NOT_RECURRING)),
          ),
        )
        .orderBy(asc(transactions.date), asc(transactions.id));
      return rows.map((row) => ({
        id: row.id,
        date: row.date,
        description: row.description,
        amount: money(row.amountCents),
        categoryId: row.categoryId,
        merchantKey: row.merchantKey ?? NO_MERCHANT_KEY,
      }));
    },

    async revision() {
      const db = await getDb();
      // total_changes() counts every row this connection has written, so any write moves it on.
      const [row] = await db.all<[number]>(sql`SELECT total_changes()`);
      return row?.[0] ?? 0;
    },
  };
}
