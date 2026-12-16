import { sql } from "drizzle-orm";
import { check, index, integer, sqliteTable, text } from "drizzle-orm/sqlite-core";

/*
 * The on-device schema. Money is always integer cents (CHECK-enforced, because SQLite would
 * otherwise happily store 12.5). Dates are ISO "YYYY-MM-DD" text, so string order is date order
 * and the (date, id) index serves both date ranges and newest-first paging.
 */

const ISO_DATE_GLOB = "[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]";

export const categories = sqliteTable("categories", {
  id: text("id").primaryKey(),
  label: text("label").notNull(),
  sortOrder: integer("sort_order").notNull(),
});

export const statements = sqliteTable(
  "statements",
  {
    id: text("id").primaryKey(),
    bankId: text("bank_id").notNull(),
    periodStart: text("period_start").notNull(),
    periodEnd: text("period_end").notNull(),
    importedAt: text("imported_at").notNull(),
    /** SHA-256 of bank id + account number: finds "same account, same period" without storing the number. */
    accountRef: text("account_ref"),
    /** SHA-256 of the PDF: the same file imported twice. */
    fileSha256: text("file_sha256"),
    transactionCount: integer("transaction_count").notNull().default(0),
  },
  (table) => [
    index("statements_period_end_idx").on(table.periodEnd),
    index("statements_file_sha256_idx").on(table.fileSha256),
    index("statements_account_period_idx").on(table.bankId, table.accountRef, table.periodStart, table.periodEnd),
  ],
);

export const transactions = sqliteTable(
  "transactions",
  {
    id: text("id").primaryKey(),
    statementId: text("statement_id").references(() => statements.id, { onDelete: "cascade" }),
    date: text("date").notNull(),
    description: text("description").notNull(),
    amountCents: integer("amount_cents").notNull(),
    balanceCents: integer("balance_cents"),
    categoryId: text("category_id").references(() => categories.id, { onDelete: "set null" }),
    /** How the category was set: 'rule', 'ai' (CHE-11) or 'user'; null when there is no category. */
    categorySource: text("category_source"),
    /** `merchantKey` from core ("kwikspar"); filled on save, null for fee parts. Rules and search use it. */
    merchantKey: text("merchant_key"),
  },
  (table) => [
    // Transactions list (newest first, keyset paging) and every date-range query (Home).
    index("transactions_date_id_idx").on(table.date, table.id),
    // Category filter and per-category history, newest first.
    index("transactions_category_date_idx").on(table.categoryId, table.date, table.id),
    // "Apply to all <merchant>" and its count.
    index("transactions_merchant_key_idx").on(table.merchantKey),
    // Deleting a statement cascades to its rows.
    index("transactions_statement_idx").on(table.statementId),
    check("transactions_amount_is_cents", sql`typeof(${table.amountCents}) = 'integer'`),
    check(
      "transactions_balance_is_cents",
      sql`${table.balanceCents} IS NULL OR typeof(${table.balanceCents}) = 'integer'`,
    ),
    check("transactions_date_is_iso", sql`${table.date} GLOB '${sql.raw(ISO_DATE_GLOB)}'`),
    check(
      "transactions_category_source_known",
      sql`${table.categorySource} IS NULL OR ${table.categorySource} IN ('rule', 'ai', 'user')`,
    ),
  ],
);

/** The user's "Apply to all <merchant>" rules; the import categorises those merchants with them. */
export const merchantRules = sqliteTable("merchant_rules", {
  merchantKey: text("merchant_key").primaryKey(),
  merchantName: text("merchant_name").notNull(),
  categoryId: text("category_id")
    .notNull()
    .references(() => categories.id, { onDelete: "cascade" }),
  updatedAt: text("updated_at").notNull(),
});

export const settings = sqliteTable("settings", {
  key: text("key").primaryKey(),
  value: text("value").notNull(),
});

/** The user's choices per detected subscription (CHE-9); detection itself is computed on read. */
export const subscriptionStates = sqliteTable(
  "subscription_states",
  {
    /** The recurring series id (the merchant key). */
    id: text("id").primaryKey(),
    status: text("status").notNull().default("active"),
    /** 1 when "Remind me 2 days before the next charge" is on. */
    reminder: integer("reminder").notNull().default(0),
    updatedAt: text("updated_at").notNull(),
  },
  (table) => [
    check("subscription_states_status_known", sql`${table.status} IN ('active', 'cancelled', 'ignored')`),
    check("subscription_states_reminder_is_flag", sql`${table.reminder} IN (0, 1)`),
  ],
);
