import { isCategorySource, isSubscriptionStatus, money, type BackupData, type BackupDataStore, type MerchantNormaliser, type Transaction } from "@checkzy/core";
import { asc } from "drizzle-orm";
import type { CheckzyDatabase } from "../proxy";
import { categories, merchantRules, settings, statements, subscriptionStates, transactions } from "../schema";
import { INSERT_CHUNK_SIZE, upsertTransactions } from "./transaction-repository";

function chunk<T>(items: readonly T[], size: number): T[][] {
  const chunks: T[][] = [];
  for (let start = 0; start < items.length; start += size) chunks.push(items.slice(start, start + size));
  return chunks;
}

function toTransaction(row: BackupData["transactions"][number]): Transaction {
  return {
    id: row.id,
    statementId: row.statementId,
    date: row.date,
    description: row.description,
    amount: money(row.amountCents),
    balance: row.balanceCents === null ? null : money(row.balanceCents),
    categoryId: row.categoryId,
    categorySource: row.categorySource,
  };
}

export function createBackupDataStore(
  getDb: () => Promise<CheckzyDatabase>,
  merchants: MerchantNormaliser,
  now: () => Date = () => new Date(),
): BackupDataStore {
  return {
    async exportData() {
      const db = await getDb();
      const txRows = await db.select().from(transactions).orderBy(asc(transactions.date), asc(transactions.id));
      const stateRows = await db.select().from(subscriptionStates).orderBy(asc(subscriptionStates.id));
      return {
        categories: await db.select().from(categories).orderBy(asc(categories.sortOrder)),
        statements: await db.select().from(statements).orderBy(asc(statements.periodStart), asc(statements.id)),
        // Derived merchant_key is left out: the restore recomputes it with the app's normaliser.
        transactions: txRows.map((row) => ({
          id: row.id,
          statementId: row.statementId,
          date: row.date,
          description: row.description,
          amountCents: row.amountCents,
          balanceCents: row.balanceCents,
          categoryId: row.categoryId,
          categorySource: row.categoryId !== null && isCategorySource(row.categorySource) ? row.categorySource : null,
        })),
        merchantRules: await db
          .select({ merchantKey: merchantRules.merchantKey, merchantName: merchantRules.merchantName, categoryId: merchantRules.categoryId })
          .from(merchantRules)
          .orderBy(asc(merchantRules.merchantKey)),
        subscriptionStates: stateRows.map((row) => ({
          id: row.id,
          status: isSubscriptionStatus(row.status) ? row.status : "active",
          reminder: row.reminder === 1,
        })),
        settings: await db.select().from(settings).orderBy(asc(settings.key)),
      };
    },

    async replaceAll(data) {
      const db = await getDb();
      const updatedAt = now().toISOString();
      // Children before parents on delete, parents before children on insert; ONE plugin transaction for all of it.
      const writes = [
        db.delete(transactions),
        db.delete(merchantRules),
        db.delete(subscriptionStates),
        db.delete(statements),
        db.delete(categories),
        db.delete(settings),
        ...chunk(data.categories, INSERT_CHUNK_SIZE).map((rows) => db.insert(categories).values(rows)),
        ...chunk(data.statements, INSERT_CHUNK_SIZE).map((rows) => db.insert(statements).values(rows)),
        ...upsertTransactions(db, data.transactions.map(toTransaction), merchants),
        ...chunk(data.merchantRules, INSERT_CHUNK_SIZE).map((rows) => db.insert(merchantRules).values(rows.map((rule) => ({ ...rule, updatedAt })))),
        ...chunk(data.subscriptionStates, INSERT_CHUNK_SIZE).map((rows) =>
          db.insert(subscriptionStates).values(rows.map((state) => ({ id: state.id, status: state.status, reminder: state.reminder ? 1 : 0, updatedAt }))),
        ),
        ...chunk(data.settings, INSERT_CHUNK_SIZE).map((rows) => db.insert(settings).values(rows)),
      ];
      const [first, ...rest] = writes;
      if (first === undefined) return;
      await db.batch([first, ...rest]);
    },
  };
}
