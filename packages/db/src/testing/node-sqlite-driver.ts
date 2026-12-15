import { DatabaseSync, type SQLInputValue } from "node:sqlite";
import type { SqliteDriver, SqlRow, SqlStatement } from "../driver";

/**
 * Test double for the device connection: real SQLite (Node's built-in), same driver contract,
 * so repository tests exercise the real Drizzle SQL. Not exported to the app bundle.
 */
export function createNodeSqliteDriver(path = ":memory:"): SqliteDriver & { readonly database: DatabaseSync } {
  const database = new DatabaseSync(path);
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
  };
}
