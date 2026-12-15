import { defineConfig } from "drizzle-kit";

/**
 * `pnpm --filter @checkzy/db db:generate` writes a new SQL migration after a schema change.
 * The files in migrations/ are bundled into the app and applied at startup (src/migrate.ts).
 * No database URL: drizzle-kit only diffs the schema against migrations/meta.
 */
export default defineConfig({
  dialect: "sqlite",
  schema: "./src/schema.ts",
  out: "./migrations",
});
