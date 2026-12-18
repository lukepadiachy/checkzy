import type {
  BackupDataStore,
  CategoryRepository,
  DataEraser,
  ChargeHistory,
  MerchantNormaliser,
  MerchantRuleRepository,
  SettingsRepository,
  StatementRepository,
  SubscriptionStateRepository,
  TransactionRepository,
  TransferCandidateSource,
} from "@checkzy/core";
import type { SqliteDriver } from "./driver";
import { backfillMerchantKeys } from "./merchant-keys";
import { migrate } from "./migrate";
import { createDatabase, type CheckzyDatabase } from "./proxy";
import { createBackupDataStore } from "./repositories/backup-data-store";
import { createCategoryRepository } from "./repositories/category-repository";
import { createChargeHistory } from "./repositories/charge-history";
import { createMerchantRuleRepository } from "./repositories/merchant-rule-repository";
import { createSettingsRepository } from "./repositories/settings-repository";
import { createStatementRepository } from "./repositories/statement-repository";
import { createSubscriptionStateRepository } from "./repositories/subscription-state-repository";
import { createTransactionRepository } from "./repositories/transaction-repository";
import { createTransferCandidateSource } from "./repositories/transfer-candidates";

/** Every repository the app uses, over one database connection. */
export interface CheckzyStore {
  readonly transactions: TransactionRepository;
  readonly categories: CategoryRepository;
  readonly statements: StatementRepository;
  readonly settings: SettingsRepository;
  readonly merchantRules: MerchantRuleRepository;
  /** Money-out rows for recurring detection (CHE-9). */
  readonly chargeHistory: ChargeHistory;
  /** Rows that could be transfers between the user's own accounts (CHE-22). */
  readonly transferCandidates: TransferCandidateSource;
  /** Cancelled / ignored / reminder choices per subscription. */
  readonly subscriptionStates: SubscriptionStateRepository;
  /** Whole-dataset export and all-or-nothing replace (backup and restore). */
  readonly backupData: BackupDataStore;
  /** Deletes the database file and its key; the next repository call starts a fresh, empty database. */
  readonly database: DataEraser;
}

export interface StoreOptions {
  /** Works out each row's merchant key on save (search, rules); must be the normaliser the app's use cases use. */
  readonly merchants: MerchantNormaliser;
  /** Called once the database is open and migrated, with how long that took (dev timing). */
  readonly onReady?: (details: {
    readonly openMs: number;
    readonly applied: readonly string[];
    /** Rows given a merchant key on this open (only after migration 0003). */
    readonly merchantKeysFilled: number;
  }) => void;
  readonly now?: () => number;
}

/**
 * Opens the database lazily, on the first repository call, and runs pending migrations.
 * The app renders immediately and each screen shows its own loading state. If opening
 * fails, the error reaches the caller and the next call tries again.
 */
export function createStore(openDriver: () => Promise<SqliteDriver>, options: StoreOptions): CheckzyStore {
  const now = options.now ?? (() => performance.now());
  let opening: Promise<{ driver: SqliteDriver; db: CheckzyDatabase }> | null = null;

  async function open(): Promise<{ driver: SqliteDriver; db: CheckzyDatabase }> {
    const started = now();
    const driver = await openDriver();
    const applied = await migrate(driver);
    const merchantKeysFilled = await backfillMerchantKeys(driver, options.merchants);
    options.onReady?.({ openMs: now() - started, applied, merchantKeysFilled });
    return { driver, db: createDatabase(driver) };
  }

  function connection(): Promise<{ driver: SqliteDriver; db: CheckzyDatabase }> {
    opening ??= open().catch((error: unknown) => {
      opening = null;
      throw error;
    });
    return opening;
  }

  const getDb = async () => (await connection()).db;

  return {
    transactions: createTransactionRepository(getDb, options.merchants),
    categories: createCategoryRepository(getDb),
    statements: createStatementRepository(getDb, options.merchants),
    settings: createSettingsRepository(getDb),
    merchantRules: createMerchantRuleRepository(getDb),
    chargeHistory: createChargeHistory(getDb),
    transferCandidates: createTransferCandidateSource(getDb),
    subscriptionStates: createSubscriptionStateRepository(getDb),
    backupData: createBackupDataStore(getDb, options.merchants),
    database: {
      async eraseAll() {
        const { driver } = await connection();
        opening = null;
        await driver.destroy();
      },
    },
  };
}
