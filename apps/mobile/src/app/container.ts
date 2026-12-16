import { CapacitorSQLite, SQLiteConnection } from "@capacitor-community/sqlite";
import { createImportCategoriser, merchantNormaliser } from "@checkzy/categorisation";
import {
  createStatementImporter,
  createSubscriptionHunter,
  type CategoryRepository,
  type ChargeHistory,
  type Clock,
  type MerchantNormaliser,
  type MerchantRuleRepository,
  type PdfTextExtractor,
  type RecurringLookup,
  type RecurringSummarySource,
  type ReminderScheduler,
  type SettingsRepository,
  type SharedStatementSource,
  type StatementImporter,
  type StatementRepository,
  type SubscriptionHunter,
  type SubscriptionStateRepository,
  type TransactionRepository,
} from "@checkzy/core";
import { createStore, openCapacitorSqlite, type SqliteDriver } from "@checkzy/db";
import { createStatementParsers } from "@checkzy/statement-parsers";
import { Capacitor } from "@capacitor/core";
import { createReminderScheduler } from "./adapters/local-notification-reminders";
import { createSharedStatements } from "./adapters/statement-share";
import { webCryptoHasher } from "./adapters/web-crypto-hasher";
import { createWorkerPdfTextExtractor } from "./adapters/worker-pdf-text-extractor";
import { recordTiming } from "./perf-log";
import { startWebSqlite } from "./web-sqlite";

/**
 * Composition root: the ONLY module that knows concrete adapters. Features get ports
 * from here (via useContainer), and tests build a container with fakes instead.
 */
export interface Container {
  readonly clock: Clock;
  readonly transactions: TransactionRepository;
  readonly categories: CategoryRepository;
  readonly statements: StatementRepository;
  readonly settings: SettingsRepository;
  /** The user's "Apply to all <merchant>" rules; every import uses them. */
  readonly merchantRules: MerchantRuleRepository;
  /** pdfjs in a Web Worker; tests swap in a Node reader. */
  readonly pdfTextExtractor: PdfTextExtractor;
  readonly statementImporter: StatementImporter;
  /** PDFs shared into the app (Android share sheet / "Open with"); nothing in the browser. */
  readonly sharedStatements: SharedStatementSource;
  /** Merchant names from bank descriptions (Home's top merchants, transaction detail, merchant rules). */
  readonly merchants: MerchantNormaliser;
  /** Debit orders and subscriptions for the Home callout (the subscription hunter). */
  readonly recurring: RecurringSummarySource;
  /** Which rows get the "Recurring" badge (the subscription hunter). */
  readonly recurringTransactions: RecurringLookup;
  /** Money-out rows recurring detection reads. */
  readonly chargeHistory: ChargeHistory;
  /** The user's cancelled / ignored / reminder choices. */
  readonly subscriptionStates: SubscriptionStateRepository;
  /** DetectRecurring computed on read and cached per data revision (Subscriptions, Home, Transactions, Import). */
  readonly subscriptions: SubscriptionHunter;
  /** Local notifications on Android; nothing in the browser. */
  readonly reminders: ReminderScheduler;
}

/** The plugin stores it as databases/checkzySQLite.db in the app's private storage. */
export const DATABASE_NAME = "checkzy";

const systemClock: Clock = { now: () => new Date() };

/**
 * Android: SQLCipher, key generated on first run and kept under the Android Keystore.
 * Browser (dev server only): jeep-sqlite in IndexedDB, unencrypted; never shipped.
 */
async function openAppDatabase(): Promise<SqliteDriver> {
  const sqlite = new SQLiteConnection(CapacitorSQLite);
  if (Capacitor.isNativePlatform()) {
    return openCapacitorSqlite(sqlite, { database: DATABASE_NAME, encrypted: true, persistToWebStore: false });
  }
  if (!import.meta.env.DEV) {
    throw new Error("Checkzy stores data only in the Android app (or on the dev server).");
  }
  await startWebSqlite(sqlite);
  return openCapacitorSqlite(sqlite, { database: DATABASE_NAME, encrypted: false, persistToWebStore: true });
}

export function createContainer(overrides: Partial<Container> = {}): Container {
  const store = createStore(openAppDatabase, {
    merchants: merchantNormaliser,
    onReady: ({ openMs }) => {
      recordTiming("Database open (key, SQLCipher, migrations)", openMs);
    },
  });
  const base = {
    clock: systemClock,
    pdfTextExtractor: overrides.pdfTextExtractor ?? createWorkerPdfTextExtractor(),
    sharedStatements: overrides.sharedStatements ?? createSharedStatements(),
    merchants: merchantNormaliser,
    reminders: overrides.reminders ?? createReminderScheduler(),
    ...store,
    ...overrides,
  };
  // Built from the final repositories, like the importer, so tests share one database.
  const subscriptions =
    overrides.subscriptions ??
    createSubscriptionHunter({
      history: base.chargeHistory,
      states: base.subscriptionStates,
      settings: base.settings,
      clock: base.clock,
      merchants: base.merchants,
    });
  // Built from the final repositories, so a test container's importer writes to the test database.
  const statementImporter =
    overrides.statementImporter ??
    createStatementImporter({
      extractor: base.pdfTextExtractor,
      parsers: createStatementParsers(),
      // User rules first (after fees), then the built-in rules; rules are read fresh for every import.
      loadCategoriser: async () => createImportCategoriser(await base.merchantRules.list(), base.merchants),
      hasher: webCryptoHasher,
      statements: base.statements,
      transactions: base.transactions,
      clock: base.clock,
      findRecurring: (incoming) => subscriptions.summariseWith(incoming),
    });
  return {
    ...base,
    subscriptions,
    recurring: overrides.recurring ?? subscriptions,
    recurringTransactions: overrides.recurringTransactions ?? subscriptions,
    statementImporter,
  };
}
