import type { DatabaseSync, SQLInputValue } from "node:sqlite";
import type { SqliteDriver, SqlRow, SqlStatement } from "../driver";

/*
 * Loaded at run time rather than imported, so bundlers never see "node:sqlite": the app's
 * jsdom screen tests use this too, and Vite refuses Node built-ins in a browser environment.
 */
const { DatabaseSync: Database } = process.getBuiltinModule("node:sqlite");

/**
 * Test double for the device connection: real SQLite (Node's built-in), same driver contract,
 * so repository tests exercise the real Drizzle SQL. Not exported to the app bundle.
 */
export function createNodeSqliteDriver(path = ":memory:"): SqliteDriver & { readonly database: DatabaseSync } {
  const database: DatabaseSync = new Database(path);
  database.exec("PRAGMA foreign_keys = ON");

  const params = ({ params: values }: SqlStatement) => values as SQLInputValue[];

  return {
    database,
    query(statement) {
      return Promise.resolve(database.prepare(statement.sql).all(...params(statement)) as SqlRow[]);
    },
    run(statement) {
      database.prepare(statement.sql).run(...params(statement));
      return Promise.resolve();
    },
    runInTransaction(statements) {
      database.exec("BEGIN");
      try {
        for (const statement of statements) database.prepare(statement.sql).run(...params(statement));
        database.exec("COMMIT");
      } catch (error) {
        database.exec("ROLLBACK");
        return Promise.reject(error instanceof Error ? error : new Error(String(error)));
      }
      return Promise.resolve();
    },
    destroy() {
      database.close();
      return Promise.resolve();
    },
  };
}
