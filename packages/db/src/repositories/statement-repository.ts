import type { MerchantNormaliser, Statement, StatementRepository } from "@checkzy/core";
import { and, count, desc, eq, sql } from "drizzle-orm";
import type { CheckzyDatabase } from "../proxy";
import { statements, transactions } from "../schema";
import { upsertTransactions } from "./transaction-repository";

function upsertStatement(db: CheckzyDatabase, statement: Statement) {
  return db
    .insert(statements)
    .values(statement)
    .onConflictDoUpdate({
      target: statements.id,
      set: {
        bankId: sql`excluded.bank_id`,
        periodStart: sql`excluded.period_start`,
        periodEnd: sql`excluded.period_end`,
        importedAt: sql`excluded.imported_at`,
        accountRef: sql`excluded.account_ref`,
        fileSha256: sql`excluded.file_sha256`,
        transactionCount: sql`excluded.transaction_count`,
      },
    });
}

/** The earliest other statement of the same bank account whose period covers the row's date (CHE-10 delete rule). */
function coveringStatement(deletedId: string) {
  return sql`(
    SELECT other.id FROM statements AS other JOIN statements AS deleted ON deleted.id = ${deletedId}
    WHERE other.id <> deleted.id AND other.bank_id = deleted.bank_id
      AND other.account_ref IS NOT NULL AND other.account_ref = deleted.account_ref
      AND ${transactions.date} BETWEEN other.period_start AND other.period_end
    ORDER BY other.period_start, other.id LIMIT 1
  )`;
}

export function createStatementRepository(
  getDb: () => Promise<CheckzyDatabase>,
  merchants: MerchantNormaliser,
): StatementRepository {
  return {
    async save(statement) {
      const db = await getDb();
      await upsertStatement(db, statement);
    },

    async list() {
      const db = await getDb();
      return db.select().from(statements).orderBy(desc(statements.periodEnd), desc(statements.id));
    },

    async findByFileSha256(fileSha256) {
      const db = await getDb();
      const [row] = await db.select().from(statements).where(eq(statements.fileSha256, fileSha256)).limit(1);
      return row ?? null;
    },

    async findByAccountAndPeriod({ bankId, accountRef, periodStart, periodEnd }) {
      const db = await getDb();
      const [row] = await db
        .select()
        .from(statements)
        .where(
          and(
            eq(statements.bankId, bankId),
            eq(statements.accountRef, accountRef),
            eq(statements.periodStart, periodStart),
            eq(statements.periodEnd, periodEnd),
          ),
        )
        .limit(1);
      return row ?? null;
    },

    async saveImport(statement, items) {
      const db = await getDb();
      // One plugin transaction: the statement and all of its rows, or none of them.
      await db.batch([upsertStatement(db, statement), ...upsertTransactions(db, items, merchants)]);
    },

    async remove(id) {
      const db = await getDb();
      const owned = eq(transactions.statementId, id);
      // Counted first (the device plugin reports no changed rows); for the confirmation message only.
      const [all] = await db.select({ rowCount: count() }).from(transactions).where(owned);
      const [kept] = await db
        .select({ rowCount: count() })
        .from(transactions)
        .where(and(owned, sql`${coveringStatement(id)} IS NOT NULL`));
      // One transaction: covered rows move to the covering statement, the rest go with the statement.
      await db.batch([
        db.update(transactions).set({ statementId: sql`coalesce(${coveringStatement(id)}, ${transactions.statementId})` }).where(owned),
        db.delete(transactions).where(owned),
        db.delete(statements).where(eq(statements.id, id)),
      ]);
      const total = all?.rowCount ?? 0;
      const keptTransactions = kept?.rowCount ?? 0;
      return { deletedTransactions: total - keptTransactions, keptTransactions };
    },
  };
}
