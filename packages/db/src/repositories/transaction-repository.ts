import {
  ALL_TRANSACTIONS,
  isCategorySource,
  money,
  type AccountId,
  type Categorisation,
  type CategoryFilter,
  type IsoDate,
  type MerchantNormaliser,
  type PeriodSummary,
  type Transaction,
  type TransactionCursor,
  type TransactionFilter,
  type TransactionPage,
  type TransactionRepository,
  type TransactionSearch,
} from "@checkzy/core";
import { and, asc, count, desc, eq, gte, inArray, isNull, lte, sql, type SQL } from "drizzle-orm";
import { storedMerchantKey } from "../merchant-keys";
import type { CheckzyDatabase } from "../proxy";
import { statements, transactions } from "../schema";
import { accountIdSql } from "./account-id";

type TransactionRow = typeof transactions.$inferSelect;

/** Rows per INSERT: 9 parameters each keeps a statement far below SQLite's variable limit. */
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
    // The CHECK constraint allows only known sources; a source without a category is dropped.
    categorySource: row.categoryId !== null && isCategorySource(row.categorySource) ? row.categorySource : null,
    statementId: row.statementId,
  };
}

function toRow(transaction: Transaction, merchants: MerchantNormaliser): TransactionRow {
  return {
    id: transaction.id,
    date: transaction.date,
    description: transaction.description,
    amountCents: transaction.amount.cents,
    balanceCents: transaction.balance?.cents ?? null,
    categoryId: transaction.categoryId,
    categorySource: transaction.categoryId === null ? null : transaction.categorySource,
    statementId: transaction.statementId,
    merchantKey: storedMerchantKey(transaction.description, merchants),
  };
}

function chunk<T>(items: readonly T[], size: number): T[][] {
  const chunks: T[][] = [];
  for (let start = 0; start < items.length; start += size) chunks.push(items.slice(start, start + size));
  return chunks;
}

/** Upsert batches; an existing row keeps its category, source and statement, so re-imports never undo the user's choice. */
export function upsertTransactions(db: CheckzyDatabase, items: readonly Transaction[], merchants: MerchantNormaliser) {
  return chunk(
    items.map((item) => toRow(item, merchants)),
    INSERT_CHUNK_SIZE,
  ).map((rows) =>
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
          // Same rule as the category: the stored source wins while a category is stored.
          categorySource: sql`case when ${transactions.categoryId} is not null then ${transactions.categorySource} else excluded.category_source end`,
          merchantKey: sql`excluded.merchant_key`,
        },
      }),
  );
}

/** `\` escapes LIKE's wildcards in what the user typed. */
function likeContaining(text: string): string {
  return `%${text.replace(/[\\%_]/g, (character) => `\\${character}`)}%`;
}

function categoryCondition(filter: CategoryFilter): SQL | undefined {
  switch (filter.kind) {
    case "all":
      return undefined;
    case "needs-category":
      return isNull(transactions.categoryId);
    case "category":
      return eq(transactions.categoryId, filter.categoryId);
    default: {
      const unhandled: never = filter;
      throw new Error(`Unhandled category filter: ${JSON.stringify(unhandled)}`);
    }
  }
}

/** The SQL form of core's `matchesSearch` (a repository test checks they agree). */
function searchCondition(search: TransactionSearch): SQL | undefined {
  switch (search.kind) {
    case "none":
      return undefined;
    case "text": {
      const pattern = likeContaining(search.text);
      // merchant_key is already lower case; LIKE ignores ASCII case anyway.
      return sql`(lower(${transactions.description}) LIKE ${pattern} ESCAPE '\\' OR ${transactions.merchantKey} LIKE ${pattern} ESCAPE '\\')`;
    }
    case "amount":
      return and(
        sql`abs(${transactions.amountCents}) BETWEEN ${search.minCents} AND ${search.maxCents}`,
        search.sign === "out" ? sql`${transactions.amountCents} < 0` : undefined,
        search.sign === "in" ? sql`${transactions.amountCents} > 0` : undefined,
      );
    default: {
      const unhandled: never = search;
      throw new Error(`Unhandled search: ${JSON.stringify(unhandled)}`);
    }
  }
}

function accountCondition(accountId: AccountId | undefined): SQL | undefined {
  if (accountId === undefined) return undefined;
  return sql`${transactions.statementId} IN (SELECT ${statements.id} FROM ${statements} WHERE ${accountIdSql} = ${accountId})`;
}

function filterCondition(filter: TransactionFilter): SQL | undefined {
  return and(categoryCondition(filter.category), searchCondition(filter.search), accountCondition(filter.accountId));
}

function setCategoryValues(categorisation: Categorisation | null) {
  return { categoryId: categorisation?.categoryId ?? null, categorySource: categorisation?.source ?? null };
}

export function createTransactionRepository(
  getDb: () => Promise<CheckzyDatabase>,
  merchants: MerchantNormaliser,
): TransactionRepository {
  return {
    async saveAll(items) {
      if (items.length === 0) return;
      const db = await getDb();
      const [first, ...rest] = upsertTransactions(db, items, merchants);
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

    async listNewestFirst({ limit, after, filter = ALL_TRANSACTIONS }): Promise<TransactionPage> {
      if (!Number.isInteger(limit) || limit < 1) throw new RangeError(`limit must be a positive integer, got ${limit}`);
      const db = await getDb();
      const matching = filterCondition(filter);
      // Keyset paging on the (date, id) index: constant cost however deep the page is.
      const rows = await db
        .select()
        .from(transactions)
        .where(
          and(
            after === null ? undefined : sql`(${transactions.date}, ${transactions.id}) < (${after.date}, ${after.id})`,
            matching,
          ),
        )
        .orderBy(desc(transactions.date), desc(transactions.id))
        .limit(limit + 1);
      const items = rows.slice(0, limit).map(toTransaction);
      const last = items.at(-1);
      const nextCursor: TransactionCursor | null =
        rows.length > limit && last !== undefined ? { date: last.date, id: last.id } : null;

      const dates = [...new Set(items.map((item) => item.date))];
      const totals =
        dates.length === 0
          ? []
          : await db
              .select({ date: transactions.date, totalCents: sql<number>`sum(${transactions.amountCents})` })
              .from(transactions)
              .where(and(inArray(transactions.date, dates), matching))
              .groupBy(transactions.date);
      return { items, nextCursor, dayTotals: totals.map(({ date, totalCents }) => ({ date, total: money(totalCents) })) };
    },

    async findById(id) {
      const db = await getDb();
      const [row] = await db.select().from(transactions).where(eq(transactions.id, id)).limit(1);
      return row === undefined ? null : toTransaction(row);
    },

    async setCategory(id, categorisation) {
      const db = await getDb();
      await db.update(transactions).set(setCategoryValues(categorisation)).where(eq(transactions.id, id));
    },

    async setCategoryForMerchant(merchantKey, categorisation) {
      if (merchantKey === "") return 0;
      const db = await getDb();
      // Counted first: the device plugin does not report changed rows. The count is for display only.
      const [row] = await db.select({ rowCount: count() }).from(transactions).where(eq(transactions.merchantKey, merchantKey));
      await db.update(transactions).set(setCategoryValues(categorisation)).where(eq(transactions.merchantKey, merchantKey));
      return row?.rowCount ?? 0;
    },

    async countForMerchant(merchantKey) {
      if (merchantKey === "") return 0;
      const db = await getDb();
      const [row] = await db.select({ rowCount: count() }).from(transactions).where(eq(transactions.merchantKey, merchantKey));
      return row?.rowCount ?? 0;
    },

    async countUncategorised(accountId) {
      const db = await getDb();
      const [row] = await db
        .select({ rowCount: count() })
        .from(transactions)
        .where(and(isNull(transactions.categoryId), accountCondition(accountId)));
      return row?.rowCount ?? 0;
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
