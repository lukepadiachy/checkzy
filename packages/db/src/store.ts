import type { CategoryRepository, SettingsRepository, StatementRepository, TransactionRepository } from "@checkzy/core";
import type { SqliteDriver } from "./driver";
import { migrate } from "./migrate";
import { createDatabase, type CheckzyDatabase } from "./proxy";
import { createCategoryRepository } from "./repositories/category-repository";
import { createSettingsRepository } from "./repositories/settings-repository";
import { createStatementRepository } from "./repositories/statement-repository";
import { createTransactionRepository } from "./repositories/transaction-repository";

/** Every repository the app uses, over one database connection. */
export interface CheckzyStore {
  readonly transactions: TransactionRepository;
  readonly categories: CategoryRepository;
  readonly statements: StatementRepository;
  readonly settings: SettingsRepository;
}

export interface StoreOptions {
  /** Called once the database is open and migrated, with how long that took (dev timing). */
  readonly onReady?: (details: { readonly openMs: number; readonly applied: readonly string[] }) => void;
  readonly now?: () => number;
}

/**
 * Opens the database lazily, on the first repository call, and runs pending migrations.
 * The app renders immediately and each screen shows its own loading state. If opening
 * fails, the error reaches the caller and the next call tries again.
 */
export function createStore(openDriver: () => Promise<SqliteDriver>, options: StoreOptions = {}): CheckzyStore {
  const now = options.now ?? (() => performance.now());
  let opening: Promise<CheckzyDatabase> | null = null;

  async function open(): Promise<CheckzyDatabase> {
    const started = now();
    const driver = await openDriver();
    const applied = await migrate(driver);
    options.onReady?.({ openMs: now() - started, applied });
    return createDatabase(driver);
  }

  function getDb(): Promise<CheckzyDatabase> {
    opening ??= open().catch((error: unknown) => {
      opening = null;
      throw error;
    });
    return opening;
  }

  return {
    transactions: createTransactionRepository(getDb),
    categories: createCategoryRepository(getDb),
    statements: createStatementRepository(getDb),
    settings: createSettingsRepository(getDb),
  };
}
