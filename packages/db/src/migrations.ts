/// <reference types="vite/client" />
import journal from "../migrations/meta/_journal.json";

/** One drizzle-kit migration, bundled into the app as text. */
export interface Migration {
  readonly tag: string;
  readonly statements: readonly string[];
}

const BREAKPOINT = "--> statement-breakpoint";

// Vite (app build) and Vitest both inline these files, so migrations need no filesystem.
const sqlFiles = import.meta.glob<string>("../migrations/*.sql", { query: "?raw", import: "default", eager: true });

export function splitStatements(sql: string): string[] {
  return sql
    .split(BREAKPOINT)
    .map((statement) => statement.trim())
    .filter((statement) => statement.length > 0);
}

/** The migrations in journal order. Throws if the journal and the SQL files disagree. */
export function loadBundledMigrations(): Migration[] {
  const migrations = [...journal.entries]
    .sort((a, b) => a.idx - b.idx)
    .map(({ tag }) => {
      const sql = sqlFiles[`../migrations/${tag}.sql`];
      if (sql === undefined) throw new Error(`Migration ${tag} is in the journal but its SQL file is missing`);
      return { tag, statements: splitStatements(sql) };
    });
  if (migrations.length !== Object.keys(sqlFiles).length) {
    throw new Error("A migration SQL file is not in migrations/meta/_journal.json; run drizzle-kit generate");
  }
  return migrations;
}
