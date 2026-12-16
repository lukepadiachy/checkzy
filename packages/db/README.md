# @checkzy/db

On-device storage (architecture D7): SQLite through `@capacitor-community/sqlite` with SQLCipher
on Android, Drizzle ORM through its `sqlite-proxy` driver, and drizzle-kit migrations.
Implements the repository ports in `@checkzy/core`. Only `apps/mobile/src/app/container.ts` uses it.

| Path | What |
|---|---|
| `src/schema.ts` | Tables: `transactions`, `categories`, `statements`, `settings`, `merchant_rules`. Money is integer cents (CHECK-enforced); dates are ISO `YYYY-MM-DD`. |
| `src/merchant-keys.ts` | Each row's `merchant_key` (core `merchantKey`, from the app's normaliser passed to `createStore`): set on save, and filled on open for rows saved before migration 0003. `""` means "no merchant" (fee parts). |
| `migrations/` | drizzle-kit output, bundled into the app as text and applied at startup by `src/migrate.ts`. |
| `src/repositories/` | Port adapters (transactions, categories, statements, settings). |
| `src/capacitor/capacitor-driver.ts` | Opens the plugin connection: SQLCipher + Keystore-held key on Android, jeep-sqlite (IndexedDB, unencrypted) on the web dev server. |
| `src/encryption-secret.ts` | First run generates a random 256-bit key and stores it in the plugin's Keystore-backed store; later runs reuse it. |
| `src/testing/` | `createTestStore()`: the same repositories on Node's built-in `node:sqlite`, for tests only. |

## Changing the schema

1. Edit `src/schema.ts`.
2. `pnpm --filter @checkzy/db db:generate` writes `migrations/NNNN_*.sql` and updates `migrations/meta/`.
   For data changes, `pnpm --filter @checkzy/db exec drizzle-kit generate --custom --name <name>`.
3. Commit the generated files. A test fails if the journal and the SQL files disagree.

Never edit a migration that has shipped: add a new one.

## Rules

- Selects must not return two columns with the same name: the plugin returns rows as objects.
- Writes that must be atomic go through `db.batch([...])` (one plugin `executeSet` transaction): `statements.saveImport` saves a statement and its rows together.
- Saving a row that exists keeps its `category_id`, `category_source` and `statement_id` (`coalesce`): a re-import never undoes the user's category, even when a user merchant rule now says otherwise. A row that still had no category takes the import's (for example a user rule's).
- `category_source` is `'rule'`, `'ai'` (CHE-11) or `'user'`, and null exactly when `category_id` is null. Migration 0003 set `'rule'` on rows that already had a category.
- Search (`listNewestFirst` with a filter) is the SQL form of core's `matchesSearch`; a test checks they agree.
