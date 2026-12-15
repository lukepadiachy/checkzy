import type { SqliteDriver } from "./driver";
import { loadBundledMigrations, type Migration } from "./migrations";

export const MIGRATIONS_TABLE = "__checkzy_migrations";

/**
 * Applies every migration not yet recorded, in order. Each migration and its bookkeeping
 * row commit together, so a crash mid-way leaves the database at the previous version.
 * Returns the tags it applied.
 */
export async function migrate(
  driver: SqliteDriver,
  migrations: readonly Migration[] = loadBundledMigrations(),
  now: () => Date = () => new Date(),
): Promise<string[]> {
  await driver.run({
    sql: `CREATE TABLE IF NOT EXISTS ${MIGRATIONS_TABLE} (tag TEXT PRIMARY KEY NOT NULL, applied_at TEXT NOT NULL)`,
    params: [],
  });
  const rows = await driver.query({ sql: `SELECT tag FROM ${MIGRATIONS_TABLE}`, params: [] });
  const applied = new Set(rows.map((row) => row["tag"]));

  const newlyApplied: string[] = [];
  for (const migration of migrations) {
    if (applied.has(migration.tag)) continue;
    await driver.runInTransaction([
      ...migration.statements.map((sql) => ({ sql, params: [] })),
      {
        sql: `INSERT INTO ${MIGRATIONS_TABLE} (tag, applied_at) VALUES (?, ?)`,
        params: [migration.tag, now().toISOString()],
      },
    ]);
    newlyApplied.push(migration.tag);
  }
  return newlyApplied;
}
