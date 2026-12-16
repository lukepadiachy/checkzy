import type { MerchantNormaliser, Statement, StatementRepository } from "@checkzy/core";
import { and, desc, eq, sql } from "drizzle-orm";
import type { CheckzyDatabase } from "../proxy";
import { statements } from "../schema";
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
  };
}
