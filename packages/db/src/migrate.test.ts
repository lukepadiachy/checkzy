import { describe, expect, it } from "vitest";
import { migrate, MIGRATIONS_TABLE } from "./migrate";
import { loadBundledMigrations, splitStatements } from "./migrations";
import { createNodeSqliteDriver } from "./testing/node-sqlite-driver";

const names = (rows: readonly Record<string, unknown>[]) => rows.map((row) => row["name"]);

describe("bundled migrations", () => {
  it("match the drizzle-kit journal, in order", () => {
    expect(loadBundledMigrations().map((migration) => migration.tag)).toEqual([
      "0000_initial_schema",
      "0001_seed_categories",
      "0002_statement_import_fields",
    ]);
  });

  it("split on drizzle-kit statement breakpoints and drop empty parts", () => {
    expect(splitStatements("CREATE TABLE a (x);--> statement-breakpoint\nCREATE TABLE b (y);\n")).toEqual([
      "CREATE TABLE a (x);",
      "CREATE TABLE b (y);",
    ]);
  });
});

describe("migrate", () => {
  it("creates the tables, the indexes and the default categories on a new database", async () => {
    const driver = createNodeSqliteDriver();

    const applied = await migrate(driver);

    expect(applied).toEqual(["0000_initial_schema", "0001_seed_categories", "0002_statement_import_fields"]);
    const tables = await driver.query({ sql: "SELECT name FROM sqlite_master WHERE type = 'table' ORDER BY name", params: [] });
    expect(names(tables)).toEqual([MIGRATIONS_TABLE, "categories", "settings", "statements", "transactions"]);
    const indexes = await driver.query({
      sql: "SELECT name FROM sqlite_master WHERE type = 'index' AND name NOT LIKE 'sqlite_%' ORDER BY name",
      params: [],
    });
    expect(names(indexes)).toEqual([
      "statements_account_period_idx",
      "statements_file_sha256_idx",
      "statements_period_end_idx",
      "transactions_category_date_idx",
      "transactions_date_id_idx",
      "transactions_statement_idx",
    ]);
    const [categories] = await driver.query({ sql: "SELECT count(*) AS n FROM categories", params: [] });
    expect(categories?.["n"]).toBe(16);
  });

  it("applies nothing the second time (every app start after the first)", async () => {
    const driver = createNodeSqliteDriver();
    await migrate(driver);

    expect(await migrate(driver)).toEqual([]);
  });

  it("applies only the new migration after an app update and keeps existing data", async () => {
    const driver = createNodeSqliteDriver();
    await migrate(driver);
    await driver.run({ sql: "INSERT INTO settings (key, value) VALUES ('payday', '25')", params: [] });
    const update = [
      ...loadBundledMigrations(),
      { tag: "0099_future_column", statements: ["ALTER TABLE settings ADD COLUMN note text"] },
    ];

    expect(await migrate(driver, update)).toEqual(["0099_future_column"]);

    const [row] = await driver.query({ sql: "SELECT value, note FROM settings WHERE key = 'payday'", params: [] });
    expect(row).toEqual({ value: "25", note: null });
  });

  it("rolls back a migration that fails part-way, so it is retried on the next start", async () => {
    const driver = createNodeSqliteDriver();
    await migrate(driver);
    const broken = [
      ...loadBundledMigrations(),
      { tag: "0002_broken", statements: ["CREATE TABLE half_done (x)", "THIS IS NOT SQL"] },
    ];

    await expect(migrate(driver, broken)).rejects.toThrow();

    const tables = await driver.query({ sql: "SELECT name FROM sqlite_master WHERE name = 'half_done'", params: [] });
    expect(tables).toEqual([]);
    const tags = await driver.query({ sql: `SELECT tag FROM ${MIGRATIONS_TABLE}`, params: [] });
    expect(tags.map((row) => row["tag"])).not.toContain("0002_broken");
  });
});
