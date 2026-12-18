import { accountIdOf, money, NOT_RECURRING_CATEGORIES, type ChargeHistory } from "@checkzy/core";
import { and, asc, eq, gte, isNull, lt, ne, notInArray, or, sql } from "drizzle-orm";
import { NO_MERCHANT_KEY } from "../merchant-keys";
import type { CheckzyDatabase } from "../proxy";
import { statements, transactions } from "../schema";

const NOT_RECURRING = [...NOT_RECURRING_CATEGORIES];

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
          bankId: statements.bankId,
          accountRef: statements.accountRef,
        })
        .from(transactions)
        .leftJoin(statements, eq(statements.id, transactions.statementId))
        .where(
          and(
            gte(transactions.date, from),
            lt(transactions.amountCents, 0),
            ne(transactions.merchantKey, NO_MERCHANT_KEY),
          // Core's canRecur also drops cash withdrawals by description; the categories are filtered here to read less.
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
        accountId: row.bankId === null ? null : accountIdOf({ bankId: row.bankId, accountRef: row.accountRef }),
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
