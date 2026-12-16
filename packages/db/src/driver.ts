/** A value SQLite can bind: Drizzle only ever passes these for this schema. */
export type SqlValue = string | number | null;

/** A row as the Capacitor plugin returns it: column name to value, in column order. */
export type SqlRow = Readonly<Record<string, unknown>>;

export interface SqlStatement {
  readonly sql: string;
  readonly params: readonly SqlValue[];
}

/**
 * The few things the repositories need from a SQLite connection. Implemented by the
 * Capacitor plugin on the device (SQLCipher) and by node:sqlite in tests, so both run
 * the same Drizzle queries through the same sqlite-proxy code path.
 */
export interface SqliteDriver {
  /** Runs a statement that returns rows. */
  query(statement: SqlStatement): Promise<readonly SqlRow[]>;
  /** Runs a statement that changes data, on its own. */
  run(statement: SqlStatement): Promise<void>;
  /** Runs every statement in one transaction: all of them apply, or none do. */
  runInTransaction(statements: readonly SqlStatement[]): Promise<void>;
  /** Closes the connection and deletes the database file (and, when encrypted, its key). The driver is unusable after. */
  destroy(): Promise<void>;
}
