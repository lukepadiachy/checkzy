import type { SQLiteConnection, SQLiteDBConnection } from "@capacitor-community/sqlite";
import type { SqliteDriver, SqlRow } from "../driver";
import { ensureEncryptionSecret, type EncryptionSecretStore, type RandomBytes } from "../encryption-secret";

/** The plugin calls this adapter makes; a seam so the open sequence is unit-tested with fakes. */
export type SqliteConnectionApi = Pick<
  SQLiteConnection,
  | "isSecretStored"
  | "setEncryptionSecret"
  | "checkConnectionsConsistency"
  | "isConnection"
  | "retrieveConnection"
  | "createConnection"
  | "saveToStore"
  | "closeConnection"
  | "clearEncryptionSecret"
>;

export type SqliteDbApi = Pick<SQLiteDBConnection, "open" | "isDBOpen" | "execute" | "query" | "run" | "executeSet" | "delete">;

export interface CapacitorSqliteOptions {
  /** The plugin stores it as databases/<name>SQLite.db in the app's private storage. */
  readonly database: string;
  /** SQLCipher with a Keystore-protected key. Android: always true. Web (jeep-sqlite) cannot encrypt. */
  readonly encrypted: boolean;
  /** Web only: write the in-memory database back to IndexedDB after every change. */
  readonly persistToWebStore: boolean;
  readonly randomBytes?: RandomBytes;
}

const VERSION = 1; // Schema versions are drizzle migrations, not the plugin's upgrade mechanism.
const READ_WRITE = false;

export function pluginSecretStore(sqlite: Pick<SqliteConnectionApi, "isSecretStored" | "setEncryptionSecret">): EncryptionSecretStore {
  return {
    async isStored() {
      return (await sqlite.isSecretStored()).result === true;
    },
    store(passphrase) {
      return sqlite.setEncryptionSecret(passphrase);
    },
  };
}

async function connect(sqlite: SqliteConnectionApi, options: CapacitorSqliteOptions): Promise<SqliteDbApi> {
  const mode = options.encrypted ? "secret" : "no-encryption";
  // After a WebView reload (dev live reload) the native side may still hold the connection.
  const consistent = (await sqlite.checkConnectionsConsistency()).result === true;
  const exists = (await sqlite.isConnection(options.database, READ_WRITE)).result === true;
  if (consistent && exists) return sqlite.retrieveConnection(options.database, READ_WRITE);
  return sqlite.createConnection(options.database, options.encrypted, mode, VERSION, READ_WRITE);
}

/**
 * Opens the app database through @capacitor-community/sqlite. When encrypted, the key is
 * created on first run (ensureEncryptionSecret) before any connection exists, so the
 * database file is never written in plain text.
 */
export async function openCapacitorSqlite(sqlite: SqliteConnectionApi, options: CapacitorSqliteOptions): Promise<SqliteDriver> {
  if (options.encrypted) {
    await ensureEncryptionSecret(pluginSecretStore(sqlite), options.randomBytes);
  }
  const db = await connect(sqlite, options);
  if ((await db.isDBOpen()).result !== true) await db.open();
  await db.execute("PRAGMA foreign_keys = ON;", false);

  const persist = async () => {
    if (options.persistToWebStore) await sqlite.saveToStore(options.database);
  };

  return {
    async query({ sql, params }) {
      const result = await db.query(sql, [...params]);
      return (result.values ?? []) as SqlRow[];
    },
    async run({ sql, params }) {
      await db.run(sql, [...params], true);
      await persist();
    },
    async runInTransaction(statements) {
      if (statements.length === 0) return;
      await db.executeSet(
        statements.map(({ sql, params }) => ({ statement: sql, values: [...params] })),
        true,
      );
      await persist();
    },
    async destroy() {
      // Delete the file while the plugin still holds the connection (it needs it), then drop the connection, then the key.
      await db.delete();
      await sqlite.closeConnection(options.database, READ_WRITE);
      if (options.encrypted) await sqlite.clearEncryptionSecret();
    },
  };
}
