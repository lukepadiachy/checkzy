import { drizzle, type AsyncBatchRemoteCallback, type AsyncRemoteCallback } from "drizzle-orm/sqlite-proxy";
import type { SqliteDriver, SqlRow, SqlValue } from "./driver";
import * as schema from "./schema";

export type CheckzyDatabase = ReturnType<typeof createDatabase>;

/**
 * Drizzle's sqlite-proxy wants positional rows (arrays); the plugin returns objects keyed by
 * column name, in select order. Object.values keeps that order for non-numeric keys, which
 * holds for every column here. Selects must not return two columns with the same name.
 */
function toPositional(row: SqlRow): unknown[] {
  return Object.values(row);
}

function toParams(params: readonly unknown[]): SqlValue[] {
  return params.map((value) => {
    if (value === null || typeof value === "string" || typeof value === "number") return value;
    throw new TypeError(`Unsupported SQL parameter type: ${typeof value}`);
  });
}

export function createDatabase(driver: SqliteDriver) {
  const callback: AsyncRemoteCallback = async (sql, params, method) => {
    const statement = { sql, params: toParams(params) };
    if (method === "run") {
      await driver.run(statement);
      return { rows: [] };
    }
    const rows = await driver.query(statement);
    if (method === "get") {
      const first = rows[0];
      // A single positional row, or undefined when nothing matched.
      return { rows: (first === undefined ? undefined : toPositional(first)) as unknown as unknown[] };
    }
    return { rows: rows.map(toPositional) };
  };

  const batchCallback: AsyncBatchRemoteCallback = async (queries) => {
    if (queries.some((query) => query.method !== "run")) {
      throw new Error("Batches are for writes only; run reads on their own.");
    }
    await driver.runInTransaction(queries.map(({ sql, params }) => ({ sql, params: toParams(params) })));
    return queries.map(() => ({ rows: [] }));
  };

  return drizzle(callback, batchCallback, { schema });
}
