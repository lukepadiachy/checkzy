import { CapacitorSQLite, SQLiteConnection } from "@capacitor-community/sqlite";
import type {
  CategoryRepository,
  Clock,
  SettingsRepository,
  StatementRepository,
  TransactionRepository,
} from "@checkzy/core";
import { createStore, openCapacitorSqlite, type SqliteDriver } from "@checkzy/db";
import { Capacitor } from "@capacitor/core";
import { DEV_TOOLS } from "./flags";
import { startWebSqlite } from "./web-sqlite";

/**
 * Composition root: the ONLY module that knows concrete adapters. Features get ports
 * from here (via useContainer), and tests build a container with fakes instead.
 * Adapters arrive with their tickets: db (CHE-4), parsers (CHE-6), ai (CHE-11).
 */
export interface Container {
  readonly clock: Clock;
  readonly transactions: TransactionRepository;
  readonly categories: CategoryRepository;
  readonly statements: StatementRepository;
  readonly settings: SettingsRepository;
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
    onReady: ({ openMs, applied }) => {
      if (!DEV_TOOLS) return;
      console.info(`[checkzy-perf] database open + migrate: ${openMs.toFixed(1)} ms (applied: ${applied.join(", ") || "none"})`);
    },
  });
  return { clock: systemClock, ...store, ...overrides };
}
