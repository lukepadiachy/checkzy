import type { StatementRepository } from "@checkzy/core";
import { desc, sql } from "drizzle-orm";
import type { CheckzyDatabase } from "../proxy";
import { statements } from "../schema";

export function createStatementRepository(getDb: () => Promise<CheckzyDatabase>): StatementRepository {
  return {
    async save(statement) {
      const db = await getDb();
      await db
        .insert(statements)
        .values(statement)
        .onConflictDoUpdate({
          target: statements.id,
          set: {
            bankId: sql`excluded.bank_id`,
            periodStart: sql`excluded.period_start`,
            periodEnd: sql`excluded.period_end`,
            importedAt: sql`excluded.imported_at`,
          },
        });
    },

    async list() {
      const db = await getDb();
      return db.select().from(statements).orderBy(desc(statements.periodEnd), desc(statements.id));
    },
  };
}
