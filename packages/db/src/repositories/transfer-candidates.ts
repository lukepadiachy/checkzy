import { accountIdOf, isCategorySource, money, TRANSFER_CATEGORIES, type TransferCandidateSource } from "@checkzy/core";
import { and, asc, eq, inArray, isNull, ne, or } from "drizzle-orm";
import type { CheckzyDatabase } from "../proxy";
import { statements, transactions } from "../schema";

export function createTransferCandidateSource(getDb: () => Promise<CheckzyDatabase>): TransferCandidateSource {
  return {
    async candidates() {
      const db = await getDb();
      const accounts = await db
        .selectDistinct({ bankId: statements.bankId, accountRef: statements.accountRef })
        .from(statements)
        .limit(2);
      // Most people have one account: nothing to match, so nothing to read.
      if (accounts.length < 2) return [];
      const rows = await db
        .select({
          id: transactions.id,
          date: transactions.date,
          amountCents: transactions.amountCents,
          categoryId: transactions.categoryId,
          categorySource: transactions.categorySource,
          bankId: statements.bankId,
          accountRef: statements.accountRef,
        })
        .from(transactions)
        .innerJoin(statements, eq(statements.id, transactions.statementId))
        .where(
          and(
            ne(transactions.amountCents, 0),
            or(isNull(transactions.categoryId), inArray(transactions.categoryId, [...TRANSFER_CATEGORIES])),
          ),
        )
        .orderBy(asc(transactions.date), asc(transactions.id));
      return rows.map((row) => ({
        id: row.id,
        date: row.date,
        amount: money(row.amountCents),
        categoryId: row.categoryId,
        categorySource: row.categoryId !== null && isCategorySource(row.categorySource) ? row.categorySource : null,
        accountId: accountIdOf(row),
      }));
    },
  };
}
