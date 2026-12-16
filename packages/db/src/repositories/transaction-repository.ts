import {
  money,
  type CategoryId,
  type IsoDate,
  type PeriodSummary,
  type Transaction,
  type TransactionCursor,
  type TransactionPage,
  type TransactionRepository,
} from "@checkzy/core";
import { and, asc, count, desc, eq, gte, inArray, isNull, lte, sql } from "drizzle-orm";
import type { CheckzyDatabase } from "../proxy";
import { transactions } from "../schema";

type TransactionRow = typeof transactions.$inferSelect;

/** Rows per INSERT: 7 parameters each keeps a statement far below SQLite's variable limit. */
export const INSERT_CHUNK_SIZE = 200;

/** Ids per `IN (...)` lookup, for the same reason. */
const LOOKUP_CHUNK_SIZE = 500;

function toTransaction(row: TransactionRow): Transaction {
  return {
    id: row.id,
    date: row.date,
    description: row.description,
    amount: money(row.amountCents),
    balance: row.balanceCents === null ? null : money(row.balanceCents),
    categoryId: row.categoryId,
    statementId: row.statementId,
  };
}

function toRow(transaction: Transaction): TransactionRow {
  return {
    id: transaction.id,
    date: transaction.date,
    description: transaction.description,
    amountCents: transaction.amount.cents,
    balanceCents: transaction.balance?.cents ?? null,
    categoryId: transaction.categoryId,
    statementId: transaction.statementId,
  };
}

function chunk<T>(items: readonly T[], size: number): T[][] {
  const chunks: T[][] = [];
  for (let start = 0; start < items.length; start += size) chunks.push(items.slice(start, start + size));
  return chunks;
}

/** Upsert batches; `coalesce` keeps an existing row's category and statement, so re-imports never undo the user's choice. */
export function upsertTransactions(db: CheckzyDatabase, items: readonly Transaction[]) {
  return chunk(items.map(toRow), INSERT_CHUNK_SIZE).map((rows) =>
    db
      .insert(transactions)
      .values(rows)
      .onConflictDoUpdate({
        target: transactions.id,
        set: {
          statementId: sql`coalesce(${transactions.statementId}, excluded.statement_id)`,
          date: sql`excluded.date`,
          description: sql`excluded.description`,
          amountCents: sql`excluded.amount_cents`,
          balanceCents: sql`excluded.balance_cents`,
          categoryId: sql`coalesce(${transactions.categoryId}, excluded.category_id)`,
        },
      }),
  );
}

export function createTransactionRepository(getDb: () => Promise<CheckzyDatabase>): TransactionRepository {
  return {
    async saveAll(items) {
      if (items.length === 0) return;
      const db = await getDb();
      const [first, ...rest] = upsertTransactions(db, items);
      if (first === undefined) return;
      await db.batch([first, ...rest]);
    },

    async findExistingIds(ids) {
      if (ids.length === 0) return new Set();
      const db = await getDb();
      const found = new Set<string>();
      for (const part of chunk(ids, LOOKUP_CHUNK_SIZE)) {
        const rows = await db.select({ id: transactions.id }).from(transactions).where(inArray(transactions.id, part));
        for (const { id } of rows) found.add(id);
      }
      return found;
    },

    async listBetween(from, to) {
      const db = await getDb();
      const rows = await db
        .select()
        .from(transactions)
        .where(and(gte(transactions.date, from), lte(transactions.date, to)))
        .orderBy(asc(transactions.date), asc(transactions.id));
      return rows.map(toTransaction);
    },

    async listNewestFirst({ limit, after, uncategorisedOnly = false }): Promise<TransactionPage> {
      if (!Number.isInteger(limit) || limit < 1) throw new RangeError(`limit must be a positive integer, got ${limit}`);
      const db = await getDb();
      // Keyset paging on the (date, id) index: constant cost however deep the page is.
      const rows = await db
        .select()
        .from(transactions)
        .where(
          and(
            after === null ? undefined : sql`(${transactions.date}, ${transactions.id}) < (${after.date}, ${after.id})`,
            uncategorisedOnly ? isNull(transactions.categoryId) : undefined,
          ),
        )
        .orderBy(desc(transactions.date), desc(transactions.id))
        .limit(limit + 1);
      const items = rows.slice(0, limit).map(toTransaction);
      const last = items.at(-1);
      const nextCursor: TransactionCursor | null =
        rows.length > limit && last !== undefined ? { date: last.date, id: last.id } : null;
      return { items, nextCursor };
    },

    async findById(id) {
      const db = await getDb();
      const [row] = await db.select().from(transactions).where(eq(transactions.id, id)).limit(1);
      return row === undefined ? null : toTransaction(row);
    },

    async setCategory(id: string, categoryId: CategoryId | null) {
      const db = await getDb();
      await db.update(transactions).set({ categoryId }).where(eq(transactions.id, id));
    },

    async summarise(from: IsoDate, to: IsoDate): Promise<PeriodSummary> {
      const db = await getDb();
      const rows = await db
        .select({
          categoryId: transactions.categoryId,
          inCents: sql<number>`coalesce(sum(case when ${transactions.amountCents} > 0 then ${transactions.amountCents} else 0 end), 0)`,
          outCents: sql<number>`coalesce(sum(case when ${transactions.amountCents} < 0 then ${transactions.amountCents} else 0 end), 0)`,
          rowCount: count(),
        })
        .from(transactions)
        .where(and(gte(transactions.date, from), lte(transactions.date, to)))
        .groupBy(transactions.categoryId);

      let inCents = 0;
      let outCents = 0;
      for (const row of rows) {
        inCents += row.inCents;
        outCents += row.outCents;
      }
      return {
        moneyIn: money(inCents),
        moneyOut: money(outCents),
        byCategory: rows
          .map((row) => ({ categoryId: row.categoryId, total: money(row.inCents + row.outCents), count: row.rowCount }))
          .sort((a, b) => a.total.cents - b.total.cents),
      };
    },

    async count() {
      const db = await getDb();
      const [row] = await db.select({ rowCount: count() }).from(transactions);
      return row?.rowCount ?? 0;
    },

    async deleteAll() {
      const db = await getDb();
      await db.delete(transactions);
    },
  };
}
