# Checkzy: architecture (v1)

Confluence: [Checkzy: Architecture (v1)](https://lukepadiachy.atlassian.net/wiki/spaces/PP/pages/294913/Checkzy+Architecture+v1) (Personal Projects space).
Status: **agreed for v1. Next: Jira setup, then CHE-1 scaffold.** Date: 2026-12-15
Inputs: [`idea.md`](./idea.md) and the [v1 designs](https://claude.ai/artifact/Puqq3QEdhCRSu9jnSgFBQk).
Every decision below has its reasoning, the alternative it beat, and sources.
Where a source is a vendor blog, it's marked *(vendor)*. Where something still
needs checking against a real build, it's marked **verify**.

---

## 1. Constraints that drive everything

| Constraint | Consequence |
|---|---|
| Statements and transactions must **never leave the phone** | No backend in v1. All parsing, storage and AI run on the device. |
| **Android first**, tested on a real Android phone, built by **Bitrise**, developed **from the command line on a Mac mini (M4, 16 GB)** | A native Android shell around a web UI, with Gradle builds that run headless |
| Small, optional **on-device AI** (LiteRT-LM + Gemma) | Needs a native Kotlin bridge. The app must work with AI switched off. |
| Must parse **Capitec PDFs** now and other banks later | The parser must be swappable per bank (Open/Closed) |
| Cheap phones and expensive data are common in South Africa | Heavy work runs off the UI thread. Models are optional Wi-Fi downloads. |

## 2. Tech stack decisions

| # | Area | Decision | Why | Rejected | Sources |
|---|---|---|---|---|---|
| D1 | Native shell | **Capacitor 8** (Android now, iOS later) | One React codebase for Android, the web and later iOS. Plugins can drop into Kotlin wherever native code is needed (AI, sharing). Requirements: **JDK 21, minSdk 24, target/compileSdk 36**. Your Mac has JDK 21 and the Android 36 platform already. | React Native (rewrites the UI and loses the web build), pure PWA (no native AI or share target; see `idea.md`) | [Capacitor 8 upgrade guide](https://capacitorjs.com/docs/updating/8-0) · [plugin 8.0 update (SDK levels)](https://capacitorjs.com/docs/updating/plugins/8-0) · [support policy](https://capacitorjs.com/docs/v8/main/reference/support-policy) · [JDK 21 build errors *(vendor)*](https://capgo.app/blog/troubleshooting-capacitor-android-build-errors/) |
| D2 | Language and build | **TypeScript (strict) + React 19 + Vite** | Typed from the domain to the UI. Vite builds the static bundle Capacitor ships. No server rendering needed. | Next.js (its server features go unused on a phone) | [Capacitor + React monorepo write-up](https://dev.to/saltorgil/from-monolith-to-monorepo-building-faster-with-turborepo-pnpm-and-capacitor-41ng) |
| D3 | Monorepo | **pnpm workspaces + Turborepo** | Strict pnpm installs stop hidden dependencies. Turborepo caches `build/test/lint` per package, locally and on Bitrise. This is the standard pattern for Vite + Capacitor apps. | Nx (heavier and more opinionated than a 1-app repo needs); a single package (no enforced layer boundaries) | [pnpm + Turborepo + Capacitor](https://dev.to/saltorgil/from-monolith-to-monorepo-building-faster-with-turborepo-pnpm-and-capacitor-41ng) · [Turborepo + pnpm 2026 guide](https://techoral.com/react/react-turborepo.html) · [pnpm monorepo pitfalls (Vite pre-bundle)](https://dev.to/ishchhabra/how-to-build-a-pnpm-monorepo-the-right-way-43d3) |
| D4 | UI | **Tailwind CSS v4 + our own `@checkzy/ui` package** (tokens taken from the Claude Design canvas), with **Radix primitives** for accessible dialogs, sheets, switches and radio groups | The design is a custom brand (emerald and amber), not a Material or iOS look. A UI kit's look would fight it. Radix gives accessibility for free. | **Ionic React**: Capacitor recommends it, but its look and component model compete with our design, and users report Tailwind integration is awkward. **Konsta UI v5**: good, but it reproduces iOS/Material styling and has no router or transitions. | [Capacitor UI guidance](https://capacitorjs.com/docs/getting-started/ui) · [Konsta UI notes (Tailwind v4, no router)](https://www.skills.sh/cap-go/capgo-skills/konsta-ui) · [Radix Primitives](https://www.radix-ui.com/primitives) |
| D5 | Routing | **TanStack Router** (file-based, typed), with the Android back button wired through `@capacitor/app` | Typed params and search (e.g. `?filter=uncategorised`) catch broken links at compile time, which makes it the most natural fit for a Vite SPA | React Router v7 (its framework mode targets server rendering; the router-only mode is untyped) | [TanStack Router vs React Router (Better Stack)](https://betterstack.com/community/comparisons/tanstack-router-vs-react-router/) · [TanStack Router 2026 guide](https://dev.to/stacknotice/tanstack-router-complete-guide-2026-type-safe-react-routing-a1c) |
| D6 | State | **TanStack Query** wraps calls to the repositories (caching and invalidation after an import). **Zustand** holds only temporary UI state (import wizard, filters). The domain state of record lives in SQLite. | One source of truth (the database). Query gives loading and error states and stale-while-revalidate for free, even with local data. | Redux (too much ceremony for local data); one global store (it would duplicate the database) | [TanStack Query](https://tanstack.com/query/latest) · [Zustand](https://github.com/pmndrs/zustand) |
| D7 | Local database | **SQLite via `@capacitor-community/sqlite` with SQLCipher encryption + Drizzle ORM** (through its `sqlite-proxy` driver). On the web build the same plugin uses `jeep-sqlite`, stored in IndexedDB. | Encrypted at rest (it's financial data), fast SQL for the "Ask" queries, typed schema, and **drizzle-kit migrations**. One database path for Android and the web. This **replaces** the "Dexie on web" row in `idea.md`. | Dexie/IndexedDB on Android (gets evicted, and no SQL for aggregates); Kysely (good, but the Capacitor dialect for this plugin is community-maintained) | [Drizzle + Capacitor SQLite (tested on Cap 8) *(vendor)*](https://capgo.app/blog/drizzle-orm-capacitor-sqlite/) · [Drizzle with SQLite in Capacitor 8](https://dev.to/jeky1950/using-sqlite-fast-sql-with-drizzle-orm-in-capacitor-8-353e) · [SQLite in Capacitor *(vendor)*](https://dev.to/capawesome/how-to-use-sqlite-in-capacitor-apps-4hlm) · [Kysely option *(vendor)*](https://capawesome.io/blog/how-to-use-kysely-with-capacitor-and-sqlite/) |
| D8 | PDF reading | **`pdfjs-dist` v5 in a Web Worker**, which returns text items *with x/y positions* so table rows can be rebuilt | It runs on the device and is maintained by Mozilla. The worker keeps the UI smooth on cheap phones, and positions are needed to rebuild Capitec's statement columns. | Server-side parsing (breaks the privacy promise); `unpdf` (a nice wrapper, but we want direct control over positions; keep it as a fallback) | [PDF.js text extraction + workers](https://pspdfkit.com/blog/2023/how-to-extract-text-from-a-pdf-using-javascript) · [pdfjs-dist registry (v5)](https://tessl.io/registry/tessl/npm-pdfjs-dist) · [unpdf](https://github.com/unjs/unpdf) |
| D9 | On-device LLM | **LiteRT-LM Kotlin API** (`com.google.ai.edge.litertlm:litertlm-android`, **version pinned**, never `latest.release`) inside our own Capacitor plugin. Models: **Gemma 4 E2B** (Smart) and **Gemma 3 1B** (Lite), as `.litertlm` files. | Google's maintained on-device runtime: the Kotlin API is stable, it uses the GPU when present, and it streams via Kotlin Flow. `engine.initialize()` can take about 10 s, so it runs on a coroutine and never on the UI thread. | WebLLM/WebGPU inside the WebView (unreliable on Android WebViews); MediaPipe LLM Inference (maintenance-only); a cloud LLM (breaks the privacy promise) | [LiteRT-LM on Android](https://ai.google.dev/edge/litert-lm/android) · [LiteRT-LM overview](https://developers.google.com/edge/litert-lm/overview) · [LiteRT-LM speed](https://developers.googleblog.com/en/blazing-fast-on-device-genai-with-litert-lm/) |
| D10 | On-device embeddings | **EmbeddingGemma 2, 270M text-only** via LiteRT-LM (the same runtime), truncated to **256 dimensions** (Matryoshka) | It does most of the categorising work in tens to a few hundred MB, so one runtime serves both embeddings and the LLM. 256 dimensions keep merchant vectors small in SQLite. Apache 2.0 weights (**verify** on the model card). | A separate ONNX runtime on Android (a second native runtime); Transformers.js on Android (WebView performance). **Transformers.js is still used for the web build.** | [LiteRT-LM embedding models](https://developers.google.com/edge/litert-lm/embedding_models) · [EmbeddingGemma 2 announcement](https://developers.googleblog.com/en/google-ai-edge-with-embeddinggemma-2/) · [EmbeddingGemma 2 details](https://thenewstack.io/?p=22839452) |
| D11 | Receiving shared PDFs | **As built (CHE-6): a small in-app plugin, `StatementSharePlugin` (Java, `apps/mobile/android`)**, with `SEND` and `VIEW` intent filters for `application/pdf`. `@capgo/capacitor-share-target` 8.0.70 was reviewed and not used: it copies on the main thread with no size limit, ignores `VIEW`, accepts any type and logs URIs. Originally planned: `@capgo/capacitor-share-target` (has a Capacitor 8 release, free) plus an Android `SEND` intent filter for `application/pdf` | Delivers "share from the Capitec app straight into Checkzy", the native advantage that was the reason for choosing Capacitor | Capawesome Share Target (needs their paid Insiders tier); older `send-intent` forks (Capacitor 5 era) | [@capgo/capacitor-share-target README](https://cdn.jsdelivr.net/npm/@capgo/capacitor-share-target@8.0.44/README.md) · [Capawesome Share Target](https://capawesome.io/plugins/share-target/) · [send-intent](https://github.com/supernotes/send-intent) |
| D12 | Other device APIs | Official plugins: **`@capacitor/app`** (back button, lifecycle), **`@capacitor/filesystem`** (backups), **`@capacitor/local-notifications`** (payday and "debit order tomorrow" reminders), **`@capacitor/share`** (export a backup). A file-picker plugin for "Browse files" (**verify** a Capacitor 8 release; otherwise use `<input type=file>`, which works in the WebView). | Maintained by the Capacitor team, with no push server needed: reminders are scheduled locally. *As built (CHE-10):* backups need neither `@capacitor/filesystem` nor `@capacitor/share`. Saving uses a small in-app plugin, `BackupFilePlugin` (Java), that opens Android's own "Save to" dialog (`ACTION_CREATE_DOCUMENT`, Storage Access Framework, so no storage permission is needed). Restoring uses `<input type=file>`, which the WebView answers with the system picker. | Firebase Cloud Messaging (would need a server and Google services for something local) | [Capacitor plugin docs](https://capacitorjs.com/docs/apis) · [Storage Access Framework](https://developer.android.com/training/data-storage/shared/documents-files) |
| D13 | Unit and component tests | **Vitest + React Testing Library + jsdom**. Parser tests use **redacted real Capitec statements** as fixtures. | Vitest runs on Vite's own config, which keeps it fast in a Vite monorepo. RTL tests behaviour, not implementation. | Jest (separate transform pipeline) | [Vitest + RTL setup](https://www.robinwieruch.de/vitest-react-testing-library/) · [How to test React apps 2026](https://scrimba.com/articles/how-to-test-react-apps-2026/) |
| D14 | End-to-end tests | **Maestro** YAML flows run against the debug APK on the emulator and the real phone (import → dashboard → subscriptions) | Simple YAML and command-line driven, it fits CLI-only development. The vendor lists Capacitor support (**verify** in a spike that WebView elements are reachable; fall back to Appium + chromedriver if not). | Playwright alone (its WebKit/Chromium is not the Capacitor WebView: no bridge or plugins); Detox (React Native only) | [Maestro README](https://raw.githubusercontent.com/mobile-dev-inc/maestro/main/README.md) · [Maestro frameworks list *(vendor)*](https://maestro.dev/insights/best-mobile-app-testing-frameworks) · [Capacitor E2E caveats](https://unpkg.com/@capgo/capgo-skills@1.2.1/skills/capacitor-testing/references/e2e.md) · [Maestro on real Android devices (AWS)](https://aws.amazon.com/blogs/devops/run-maestro-tests-on-real-android-devices-using-aws-device-farm/) |
| D15 | Enforcing architecture | **dependency-cruiser** rules in CI (e.g. `core` can't import React, Capacitor or Drizzle) + ESLint (typescript-eslint, strict) | Clean architecture only lasts if the build enforces it | Convention only | [dependency-cruiser](https://github.com/sverweij/dependency-cruiser) · [typescript-eslint](https://typescript-eslint.io/) |
| D16 | CI/CD | **GitHub Actions for PR checks** (`.github/workflows/pr.yml`: required jobs `validate`, `web`, `android`), **Bitrise release-only** (`bitrise.yml`: push to `main` builds a signed AAB and deploys it to the Play internal track). Both use **pnpm + Turborepo** (`turbo run lint typecheck test build`), with the pnpm store, Turborepo and Gradle caches saved between runs. | Standard GitHub-hosted runners are **free and unlimited for public repositories**, so PR checks cost nothing and run in parallel on every push. Bitrise's free Hobby plan has a monthly credit allowance, so spending it only on releases keeps it for what Bitrise is best at: Android code signing and Play deployment without keystores in GitHub. The PR checks report as GitHub status checks, which rulesets can require (D20). Turborepo skips packages that didn't change. | Bitrise for PRs too (burns Hobby credits on every push; was the original plan); GitHub Actions for releases too (would need the upload keystore and Play key as GitHub secrets; possible later) | [GitHub Actions billing (free for public repos)](https://docs.github.com/en/billing/concepts/product-billing/github-actions) · [Bitrise Hobby plan](https://bitrise.io/hobby-plan) · [Bitrise steplib](https://github.com/bitrise-io/bitrise-steplib) · [Security hardening for GitHub Actions (script injection)](https://docs.github.com/en/actions/reference/security/secure-use) |

## 3. Architecture style: Clean Architecture, by feature, offline-first

The rule: **dependencies point inward.** The domain knows nothing about React,
Capacitor, SQLite, PDFs or AI. Everything outside the domain plugs in through
**ports** (interfaces), and adapters implement them (Ports & Adapters /
hexagonal).

```mermaid
flowchart LR
  subgraph App["apps/mobile (React UI + composition root)"]
    UI[Feature screens<br/>onboarding · import · home · transactions · subscriptions · ask · settings]
    DI[Composition root<br/>wires adapters → ports]
  end
  subgraph Core["packages/core (pure TypeScript)"]
    UC[Use cases<br/>ImportStatement · CategoriseTransactions<br/>DetectRecurring · ComputeCycleSummary · AskMoney]
    DOM[Domain<br/>Transaction · Money · Merchant · Category<br/>RecurringCharge · PaydayCycle]
    PORTS[[Ports<br/>StatementParser · TransactionRepository<br/>Categoriser · EmbeddingService · LlmService<br/>Clock · ModelStore · Notifier]]
  end
  subgraph Adapters["Adapters (packages)"]
    PARSE[statement-parsers<br/>CapitecPdfParser, FnbPdfParser]
    CAT[categorisation<br/>rules · SA merchant list · pipeline]
    DB[db<br/>Drizzle + SQLCipher repositories]
    AI[ai<br/>TS facade · web impl]
    NAT[capacitor-ai<br/>Kotlin · LiteRT-LM]
  end
  UI --> UC
  DI --> PORTS
  UC --> DOM
  UC --> PORTS
  PARSE -. implements .-> PORTS
  CAT -. implements .-> PORTS
  DB -. implements .-> PORTS
  AI -. implements .-> PORTS
  AI --> NAT
```

### SOLID and clean code, applied to this app

| Principle | Where it shows up |
|---|---|
| **S**ingle responsibility | Each use case does one job (`DetectRecurring` doesn't save anything; `ImportStatement` coordinates). React components render. Hooks call use cases. |
| **O**pen/closed | **New bank = a new `StatementParser` class plus registration.** No existing parser changes. New categorisation step = a new link in the chain. |
| **L**iskov substitution | `LiteRtLlmService` (Android), `NoopLlmService` (AI off) and `FakeLlmService` (tests) are interchangeable behind `LlmService`, and the app must behave correctly with the no-op version. |
| **I**nterface segregation | `EmbeddingService` and `LlmService` are separate ports, so Lite or Off mode can have embeddings without an LLM. Repositories are split by aggregate, not one god-DAO. |
| **D**ependency inversion | Use cases depend on ports. **`apps/mobile/src/app/container.ts` is the only place** that knows the concrete adapters. Tests inject fakes there. |
| Patterns | **Strategy** (parsers per bank), **Chain of Responsibility** (categoriser pipeline), **Repository**, **Adapter** (native plugin to port), **Facade** (`@checkzy/ai`). |
| Money | Stored as **integer cents** (`bigint`-safe numbers), never floats. Rand formatting lives only in `@checkzy/ui`. |

### Mobile principles applied

- **Offline-first by construction.** There's no network in the core flow. The
  only network use is the optional model download (HTTPS, with a checksum).
- **UI thread stays free.** PDF parsing runs in a Web Worker. LLM and
  embedding calls run on Kotlin coroutines (`Dispatchers.Default`). Long lists
  use virtualization (TanStack Virtual).
- **Lifecycle-aware.** On `appStateChange` to background: release the
  LiteRT-LM engine (free 1–3 GB of RAM) and checkpoint SQLite. Load lazily on
  next use.
- **Android back button and navigation.** `@capacitor/app` `backButton` goes to
  router history, closes bottom sheets first, and exits from Home.
- **Least privilege.** No contacts, location, camera or storage permissions.
  The share target and file picker use the system UI.
- **Data at rest.** SQLCipher database with its key held by the Android
  Keystore. `android:allowBackup="false"` plus data-extraction rules, so
  financial data never goes into cloud or adb backups. Backups are **only** our
  user-held encrypted export.
  *As built (CHE-4):* on first run the app generates a random 256-bit key and
  hands it once to the SQLite plugin, which keeps it in EncryptedSharedPreferences
  (AES-256-GCM) under an Android Keystore master key. It is used as a SQLCipher
  raw key (`x'…'`, no PBKDF2 stretching) and is never read back into JavaScript.
  Capacitor's `loggingBehavior` is `none`, because its debug logging would
  otherwise print plugin arguments (including that key) to logcat. The web build
  uses jeep-sqlite (IndexedDB, unencrypted) on the dev server only.
- **WebView hardening.** A strict Content Security Policy (`connect-src`
  limited to the model host), no remote code, no analytics or ads SDKs.
- **Accessible and fast to start.** Routes are lazy-loaded. Targets are at least
  48 dp. Text scales with the system font size.

## 4. Key flows

**Import statement**
1. A PDF arrives (share target or picker), then `ImportStatement`.
2. `pdfWorker.extract(bytes)` returns text items with positions.
3. `ParserRegistry.detect()` picks the bank's parser (`CapitecPdfParser` or `FnbPdfParser`), which returns `RawTransaction[]`.
4. `dedupe` checks the statement fingerprint (hash of account, period and totals), which triggers the duplicate screen if it matches.
5. `CategoriseTransactions` runs the pipeline:
   1. `UserRuleCategoriser` (the "apply to all Kwikspar" rules)
   2. `SaMerchantDictionary` (curated JSON of local merchants)
   3. `EmbeddingCategoriser` (nearest labelled merchant, accepted when cosine ≥ threshold)
   4. `LlmCategoriser` (JSON-schema output, only if a model is installed)
   5. `Uncategorised`

   *As built (CHE-6/CHE-8):* fee lines come first (a fee part carries the merchant's name but is always the bank's), then
   `UserRuleCategoriser`, the dictionary and Capitec's own label; links 3 and 4 arrive with CHE-11. Each link returns
   `{ categoryId, source }` (`rule` / `ai` / `user`), stored per transaction as `category_source`. The import reads the
   user's merchant rules (`merchant_rules` table, `MerchantRuleRepository` port) once per import.
6. `DetectRecurring` runs. It's deterministic: group by normalised merchant, interval about 30 ± 3 days, amount tolerance. It flags *new*, *went up*, *possible duplicate* and *long-running*.

   *As built (CHE-9):* the import runs `DetectRecurring` over the stored history plus the new rows (before saving) only to
   report the count on 06 and the card on 07. Detection is **computed on read**, not stored: the `SubscriptionHunter` reads
   the money-out rows of the last 800 days (`ChargeHistory` port), runs `DetectRecurring` and caches the result until
   SQLite's `total_changes()` (any write), the day or the payday changes. Home's callout, the Subscriptions screens and the
   Transactions "Recurring" badge share that one run. Measured on the emulator: 5 000 rows (4 543 money out) read in 65 ms
   (median 35 ms) and detected in 11 ms (median 9 ms); 25 000 rows (10 012 in the window) read in 87 ms, detected in 24 ms.
   Only the user's choices (cancelled / ignored / reminder) are stored, in `subscription_states` (migration 0004).
7. Everything is saved in one transaction, and the Home and Subscriptions queries are invalidated.

### Recurring detection rules (CHE-9)

Code: `packages/core/src/domain/recurring.ts` (detection) and `subscriptions.ts` (totals, labels, reminders).

| Rule | Value |
|---|---|
| Grouping | CHE-8's merchant key, per account (CHE-22). The account that paid a merchant first keeps the merchant key as its id; another account's is `key@account`. Charges of the same amount on the same day are one occurrence charged N times (two Spotify accounts). |
| Left out | Money in, bank fees, transfers, savings, cash withdrawals (they repeat, but are the user's own money). |
| Cadence | Tried in order: weekly (7 days, ±1), monthly (same day of month, ±3; the 31st is the 30th in November), yearly (same date, ±7). |
| Weekends and SA public holidays | A charge on the working day before or after the expected date always matches, however far that is (Good Friday to Tuesday is 4 days). |
| Skipped period | One missed period inside a series is allowed; two in a row end it. |
| Amount stability | Each charge within 50% of the next (otherwise it is something else); within 2% or R1 counts as the same price. |
| Debit order markers | Capitec's "Debit Order:" and "Recurring Card Purchase:" prefixes; FNB's "DebiCheck", "Internal Debit Order" and "Magtape Debit". A marked charge counts from its first occurrence. |
| Minimum occurrences | Unmarked: weekly 4, monthly 3, yearly 2. Marked monthly: 1. |
| Not a shop you visit often | Unmarked series must hold at least half of that merchant's charges in its time span, and change price at most once. Checkers (often, varying amounts) fails. |
| Lapsed | Two expected charges missed (one, for yearly) by the newest row in that account's history: left off the list unless the user cancelled or ignored it. |
| Monthly total | Sum of active items' monthly equivalents: weekly x 52 / 12, monthly x 1, yearly / 12 (rounded to the cent). A possible duplicate counts every charge (Spotify x2 is R139.98). Yearly total is the exact yearly cost per item. |
| Went up | The latest price change is an increase at one of the last two charges ("Went up R60"). |
| Possible duplicate | The latest occurrence was charged more than once that day, or two accounts are both still paying the merchant (and the user cancelled neither). |
| New this month | The merchant's first-ever charge falls in the current payday cycle (`cycleFor`), and that account's history starts before that cycle. |
| Check it | A card subscription (not a debit order) in a discretionary category (Subscriptions, Entertainment), charged every month for 6+ months with no gap. Streaming and app subscriptions are the classic forgotten charges; debit orders are contracts people signed deliberately. |
| Next charge | The next expected date after the latest charge, before any weekend shift, moved on by whole periods until it is today or later. |
| Reminder | 2 days before the next charge at 09:00 phone time (1 Jan reminds on 30 Dec), inexact (`setAndAllowWhileIdle`): no exact-alarm permission. Rescheduled at start-up, after each import and on every toggle, cancel, ignore or restore. |
| Known limit | One series per merchant and account: two different debit orders from the same company show as one (the one that fits the newest charge). |

### Old-statement hint on Home (CHE-14)

Code: `packages/core/src/domain/statement-freshness.ts`, used by `computeCycleSummary` (`CycleSummary.staleAccounts`).

| Case | Hint |
|---|---|
| Newest imported statement (largest `periodEnd` from `StatementRepository.list()`) ends more than 1 day before today | "Your statement ends 30 Nov. Import a newer one for this cycle's full picture." with Import statement |
| Several accounts (CHE-22) | Judged per account, and named: "Your FNB statement ends 30 Nov.", or "Your Capitec and FNB statements are out of date." An account with nothing in the last three cycles counts as closed and isn't named. |
| It ends today or yesterday (banks often only offer statements up to yesterday) | None |
| Rows but no statement (developer-tools samples) | None: there is no statement date to judge by |
| No transactions (empty Home) | None: the empty state already asks for an import |
| A statement from another year | The year is added ("31 Dec 2025") |

It is part of Home's summary query, so it follows the same refreshes: a new day (`useToday`, resume and midnight) and
every import, statement delete or restore (`invalidateQueries` with `refetchType: "all"`).

### Several accounts in one view (CHE-22)

Code: `packages/core/src/domain/account.ts`, `own-transfers.ts`, `use-cases/compute-cycle-summary.ts`.

An account is `bank_id` + `account_ref`, both already on `statements`, so there is no migration and the backup format is
unchanged. Account names, filters and groupings only show when statements from more than one account are imported. Two
accounts at one bank are numbered in import order ("Capitec 1", "Capitec 2"), because the account number is never stored.

**Transfers between the user's own accounts** are left out of Home's spending, income, safe to spend, categories and
merchants, and marked "Between your accounts" in Transactions. They are computed on read (`OwnTransferLookup`, cached
until any write, like the subscription hunter), never stored:

| Rule | Value |
|---|---|
| Out | Money out categorised Transfers or Savings. A purchase or an uncategorised payment never matches. |
| In | The same amount coming in to another account, 1 day before to 3 days after. Uncategorised, Transfers, Savings, or Income set by a rule. |
| Several candidates | Closest dates first; each row is in one pair at most. |
| Correcting it | Any other category the user picks on either side undoes the match. Choosing Transfers on a missed payment lets it match. |
| Known limit | Paying someone and receiving the same amount from someone else in another account within those days looks like a transfer until the user changes the category. |

| Elsewhere | Rule |
|---|---|
| Bank fees | The total, then each bank's share when there are two or more banks. |
| Change vs last cycle | Shown only when every account with rows this cycle has history before the last one, so a newly added bank doesn't make everything look "up". |

### Backup, restore and delete (CHE-10)

**Backup file format, v1** (`packages/core/src/domain/backup-file.ts`, `backup-data.ts`, `use-cases/backup.ts`). One binary file, `checkzy-backup-YYYY-MM-DD.checkzy`:

| Offset | Bytes | Field |
|---|---|---|
| 0 | 7 | Magic `CHECKZY` (ASCII) |
| 7 | 1 | Envelope format version (`1`) |
| 8 | 1 | KDF id (`1` = PBKDF2-HMAC-SHA256) |
| 9 | 4 | PBKDF2 iterations, unsigned big-endian (`600000`) |
| 13 | 1 | Salt length (`16`) |
| 14 | 16 | Salt, fresh random bytes per backup |
| 30 | 1 | Nonce length (`12`) |
| 31 | 12 | AES-GCM nonce, fresh random bytes per backup |
| 43 | n + 16 | AES-256-GCM ciphertext and 128-bit tag. AAD = bytes 0 to 42 (the whole header) |
| end - 32 | 32 | SHA-256 of everything before it |

- **Crypto:** WebCrypto only (the WebView's BoringSSL on the phone, Node's in tests): no new dependency. The key is
  PBKDF2-HMAC-SHA256 over the NFC-normalised passphrase, 600 000 iterations (the [OWASP Password Storage Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html)
  figure), 16-byte salt, to a non-extractable AES-256-GCM key (96-bit nonce, per [NIST SP 800-38D](https://csrc.nist.gov/pubs/sp/800/38/d/final)). Argon2id was
  rejected because WebCrypto does not offer it and a pure-JS version adds a dependency and is slow on mid-range phones.
  A reader accepts 100 000 to 10 000 000 iterations, so a crafted header can neither weaken a restore nor hang it.
- **Why a checksum as well as GCM:** GCM alone cannot tell a wrong passphrase from a damaged file. The unkeyed SHA-256
  trailer is checked first. If it fails, the message is "This backup file is damaged". If it passes and GCM then fails,
  the message is "That passphrase is wrong". The checksum is not a security control, because anyone can recompute it. Integrity and
  authenticity come from GCM, so a forged checksum still ends in a refused restore.
- **Plaintext:** UTF-8 JSON `{ format: "checkzy-backup", dataVersion: 1, createdAt, data }`. `data` is a logical export
  of every user table: categories, statements, transactions (integer cents, no derived `merchant_key`, which the restore
  recomputes), merchant rules, subscription states and settings. `lastBackupAt` is left out, because it describes this phone. The
  SQLCipher key and any Keystore material are never part of it. The decoder checks every field (types, integer cents,
  ISO dates, known statuses and sources) and that every row's category and statement exist in the file.
- **Versions:** the envelope version and the data version are separate. A newer one of either is refused with "This
  backup is from a newer version of Checkzy. Update the app, then try again." An older data version is upgraded step by
  step in core (`UPGRADES`, empty while v1 is the only version). The restore then writes through the current schema, so
  database migrations and backup versions never depend on each other.
- **Passphrase rule:** at least 12 characters (counted as graphemes), not one character repeated, at most 1 024, typed
  twice. The form states the rule before anything is typed. The passphrase is never stored, logged or sent anywhere.
- **Restore:** signature, version, checksum, GCM and the data checks all pass before the database is touched. Then
  `BackupDataStore.replaceAll` deletes and re-inserts every table in **one** plugin transaction (all or nothing; tested
  with a bad row that rolls everything back). The restored file counts as the last backup. Afterwards every query is
  dropped (payday and onboarding come from the file), and reminders are rescheduled.
- **Backup reminder:** nudge when the last backup is **more than 30 days** old. If the user has never backed up, the
  30 days count from the earliest import still on the phone. There is no nudge without any transaction, and none for
  sample data with no statement.

**Deleting one statement.** CHE-6 keeps a transaction's `statement_id` on the statement that first brought it in, so a
plain cascade would also delete rows an overlapping statement still lists. Rows of the deleted statement whose date falls
inside another statement of the **same bank and account** (`account_ref`) move to that statement (the earliest such
period). Statement transaction ids are derived from account, date, description, amount and balance, so those rows are
the same transactions that statement lists. Every other row of the deleted statement is deleted. All of this runs in one
transaction. Merchant rules and subscription choices stay. Home, Transactions and Subscriptions refresh, and reminders
are rescheduled. Tested with the synthetic October and 3-month fixtures in both import orders.

**Delete all data.** Reminders are cancelled first, so a pending notification can't name a merchant after the data is
gone. Then the store deletes the SQLCipher file (the plugin's `deleteDatabase`, while it still holds the connection),
closes the connection and clears the Keystore-protected key (`clearEncryptionSecret`). Then any cached shared-PDF copies
are removed (`StatementShare.releaseAll`). The web app then reloads from scratch, so no cached query, subscription-hunter
result or connection survives. The start-up gate finds no settings and shows Welcome, and the next open creates a new
key and an empty database. Model files arrive with CHE-11 and will join the same `DataEraser` list. Verified on the
emulator with `run-as` (file inode and contents changed, key material changed, pending reminder cancelled):
[`images/che-10/verification.md`](./images/che-10/verification.md).

**AI summary and Ask:** the use cases compute numbers in SQL/TypeScript first.
The LLM only *phrases* pre-computed facts (summary), or turns a question into a
**whitelisted query intent** (e.g. `{intent:"spend_by_category", category:"fuel", period:"2026-10"}`),
which the app runs against SQLite. The model never sees raw statements and never
writes SQL.

## 5. Monorepo structure

```
checkzy/
├── apps/
│   └── mobile/                         # React 19 + Vite + Capacitor 8: the only deployable
│       ├── android/                    # Capacitor-generated native project (committed)
│       ├── src/
│       │   ├── app/                    # composition root
│       │   │   ├── container.ts        #   wires adapters → core ports (only place that knows concretes)
│       │   │   ├── providers.tsx       #   QueryClient, theme, container context
│       │   │   ├── router.tsx          #   TanStack Router + Android back-button bridge
│       │   │   └── lifecycle.ts        #   appStateChange → release AI engine, DB checkpoint
│       │   ├── routes/                 # file-based routes (thin: pick a feature screen)
│       │   ├── features/               # one folder per design area
│       │   │   ├── onboarding/         #   ui/ hooks/ index.ts
│       │   │   ├── import/             #   share-target listener, picker, progress, errors
│       │   │   ├── home/
│       │   │   ├── transactions/
│       │   │   ├── subscriptions/
│       │   │   ├── ask/                #   v1.1
│       │   │   └── settings/           #   backup, AI setup, delete-all
│       │   ├── workers/pdf.worker.ts   # pdfjs-dist text + positions
│       │   └── main.tsx
│       ├── capacitor.config.ts
│       └── vite.config.ts
├── packages/
│   ├── core/                           # domain + use cases + ports. ZERO runtime deps.
│   │   └── src/{domain,usecases,ports}/
│   ├── statement-parsers/              # StatementParser implementations + ParserRegistry
│   │   ├── src/capitec/
│   │   ├── src/fnb/
│   │   └── fixtures/                   # REDACTED statements only (real ones gitignored)
│   ├── categorisation/                 # pipeline, user rules, SA merchant dictionary (JSON)
│   ├── db/                             # Drizzle schema, drizzle-kit migrations, repositories
│   ├── ai/                             # @checkzy/ai facade: LlmService/EmbeddingService adapters,
│   │                                   #   web impl (Transformers.js embeddings, LLM off), model catalogue
│   ├── capacitor-ai/                   # native Capacitor plugin (Kotlin, LiteRT-LM)
│   │   ├── android/src/main/java/za/co/checkzy/ai/
│   │   │   ├── CheckzyAiPlugin.kt      #   @CapacitorPlugin: capabilities, download, embed, generate
│   │   │   ├── EngineManager.kt        #   lazy init on coroutine, release on background
│   │   │   └── ModelDownloader.kt      #   WorkManager, Wi-Fi constraint, SHA-256 verify
│   │   └── src/definitions.ts          #   TS interface shared with the web build
│   ├── ui/                             # design system: tokens (from Claude Design), Tailwind preset,
│   │                                   #   Radix-based components, money formatting (R1 240.50)
│   └── config/                         # shared tsconfig, eslint, vitest, dependency-cruiser presets
├── tools/
│   ├── git/                            # branch/commit rules shared by Lefthook and the PR `validate` job
│   └── eval/                           # Mac-mini only: Ollama prompt evals vs labelled CSV (gitignored data)
├── e2e/
│   └── maestro/                        # import.yaml, subscriptions.yaml, …
├── .github/                            # PR checks workflow (validate/web/android), Dependabot, PR template
├── bitrise.yml                         # release only: signed AAB to the Play internal track (D16)
├── lefthook.yml                        # local git hooks (D20)
├── turbo.json
├── pnpm-workspace.yaml                 # apps/*, packages/*
├── .dependency-cruiser.cjs             # layer rules (see below)
└── CLAUDE.md                           # states the stack so dev agents load the right skills
```

**Layer rules (enforced by dependency-cruiser in CI):**
- `packages/core` imports **nothing** from other workspace packages, React,
  Capacitor, Drizzle or pdfjs.
- `statement-parsers`, `categorisation`, `db` and `ai` may import `core` only
  (plus their own libraries).
- `apps/mobile/src/features/*` talk to use cases through hooks. They must not
  import `db` or `capacitor-ai` directly; only `app/container.ts` does.
- `ui` has no domain imports (only types for money formatting).

## 6. Dev workflow (CLI only, as in `idea.md` §8)

```bash
pnpm i
pnpm turbo run dev --filter=mobile          # browser, fastest UI loop
pnpm turbo run test lint typecheck          # everything, cached
pnpm --filter mobile exec cap run android -l --external   # live reload on phone/emulator
pnpm --filter mobile exec cap sync android  # after plugin changes
maestro test e2e/maestro
```

CI change from `idea.md` §9 (D16): every PR runs `corepack enable && pnpm i --frozen-lockfile`,
then `pnpm turbo run lint typecheck test build` (`web` job) and `pnpm android:sync` +
`./gradlew assembleDebug` (`android` job) on GitHub Actions. Bitrise runs the same steps on
`main` only, then signs the AAB and deploys it to the Play internal track.

## 7. Spikes to run before the full build (about 1 week)

1. **Capitec parser spike.** Run pdfjs positions on 3 of your real statements
   and confirm the rows rebuild correctly (the biggest technical risk).
2. **LiteRT-LM spike.** A plain Kotlin test app on your Android phone loads
   Gemma 3 1B and EmbeddingGemma 2. Measure load time, RAM and
   tokens per second. Confirm the exact `.litertlm` model files and licences on
   Hugging Face (litert-community).
3. **Maestro + Capacitor WebView.** Confirm a flow can tap WebView buttons. If
   not, switch E2E to Appium.
4. **Drizzle + SQLCipher on Android 36.** Run migrations, check encryption is
   on, and benchmark 5 years of transactions (about 25k rows).
   **Done in CHE-4** (emulator, API 37): migrations run at startup, the pulled
   file is not readable by `sqlite3`, and every Home/Transactions query on
   24,926 rows takes under 10 ms. Evidence: [`images/che-4/verification.md`](./images/che-4/verification.md).

## 8. Dev agents and skills (all in place)

| Need | Covered by | Status |
|---|---|---|
| React/TS UI in `apps/mobile`, `packages/ui` | `frontend-dev` agent + `react-developer`, `typescript-developer`, `web-styling`, `engineering-principles` | ✅ |
| Pure TS packages (`core`, parsers, categorisation, db) | `typescript-developer` + `engineering-principles` (and `node-developer` for the tooling) | ✅ |
| Capacitor 8, Android project, plugins, share target, lifecycle | **`mobile-dev` agent + `capacitor-mobile` skill** (created 2026-12-15) | ✅ |
| Android Kotlin native plugin (LiteRT-LM, coroutines, WorkManager) | `capacitor-mobile` §4 and §6. `kotlin-developer` covers language idioms only (it's server-focused). | ✅ |
| Mobile security (MASVS), Maestro E2E, Bitrise | `capacitor-mobile` §7–§9 | ✅ |
| Gradle/AGP, R8, LiteRT-LM, intent/permission security, edge-to-edge | **Google `android-skills` plugin v1.0.27** (official, Apache 2.0, 44 skills), installed 2026-12-15 and wired into `mobile-dev`'s detection table | ✅ |
| PRs | `pr-template` skill (global rule) | ✅ |
| Routing agents to this stack | Project [`CLAUDE.md`](../CLAUDE.md) (stack, agents, architecture rules, git workflow, definition of done) + global `~/.claude/CLAUDE.md` now routes mobile work to `mobile-dev` | ✅ |

**What was created:**
- `~/.claude/skills/capacitor-mobile/SKILL.md` is grounded in the
  [Capacitor Android plugin guide](https://capacitorjs.com/docs/plugins/android),
  [Android security](https://developer.android.com/privacy-and-security/security-best-practices),
  [backup best practices](https://developer.android.com/privacy-and-security/risks/backup-best-practices),
  [LiteRT-LM Android](https://ai.google.dev/edge/litert-lm/android),
  [Maestro WebViews](https://docs.maestro.dev/platform-support/web-views) and
  [OWASP MASVS](https://mas.owasp.org/MASVS/).
- `~/.claude/agents/mobile-dev.md` preloads `engineering-principles` +
  `capacitor-mobile` and detects React/TS skills
  ([subagent format](https://code.claude.com/docs/en/sub-agents)).

**Existing skill packs found online:**

| Source | Decision |
|---|---|
| **Google `android/skills`** (official) | **Recommended add-on.** Reputable, and it complements our skill on the native side. [repo](https://github.com/android/skills) · [docs](https://developer.android.com/tools/agents/android-skills) |
| **Capawesome `capawesome-team/skills`** (MIT, ~30 skills) | **Reference only.** Good quality, but vendor-focused (steers toward their plugins and cloud). [announcement](https://capawesome.io/blog/announcing-open-source-ai-agent-skills-for-capacitor/) |
| **Capgo `capgo-skills`** (~55 skills) | **Not installed.** Google warns that large third-party skill collections can be untested or malicious, which fits our security stance. [listing](https://skills.sh/cap-go/capgo-skills) |

*Rejected:* stretching `frontend-dev` and the server-focused `kotlin-developer`
to cover native work. That gives no guidance on Capacitor plugins, Android
security or on-device AI, which is where this app's risk is.

## 9. Changes this makes to `idea.md`

- §6 tooling: "IndexedDB via Dexie" is replaced by **SQLite + SQLCipher +
  Drizzle on both Android and the web** (D7).
- §7: the embedding step is **EmbeddingGemma 2 (270M) via LiteRT-LM** on
  Android, and Transformers.js only on the web (D10).
- §9: CI uses **pnpm + Turborepo**; PR checks moved to **GitHub Actions** and Bitrise is release-only (D16).

## 10. Delivery: Jira, branches and feature flags

| # | Decision | Why | Rejected |
|---|---|---|---|
| D17 | **Jira:** a company-managed Scrum project **Checkzy, key `CHE`**, shown on one **"Personal Projects"** Scrum board (filter `project in (CHE, …)`). Checkzy gets its own swimlane and quick filter. | Jira derives ticket ids from the project key, so `CHE-123` needs its own project. A multi-project board gives one place for every personal project, and each future project gets its own key. Company-managed is required because team-managed projects allow only their single built-in board. | Using SCRUM/"Yiachy" for everything (ids would be `SCRUM-n`); a team-managed CHE project (can't join a shared board) |
| D18 | **Git:** `feature → develop → main`. Branch off `develop` as `feat/{ticket-id}-{description}` with a **lowercase** id (`feat/che-123-import-capitec-statement`). Delete after merging to `develop`. Release PRs go `develop → main`. | Clean history, ticket traceability from branch to PR to Jira (Jira links branches whose names contain the key), and `main` always equals what Bitrise shipped | Trunk-based development (fine later, but a release branch suits Play-track releases); GitFlow release/hotfix branches (more ceremony than a solo project needs) |
| D19 | **Feature flags:** local, typed, build-time flags (`apps/mobile/src/app/flags.ts`) for `ai` and `ask` | No backend or accounts, and nothing leaves the phone | **LaunchDarkly:** its SDK makes network calls and sends device context to a third party, which breaks the privacy promise and costs money for no v1 benefit. Revisit if a backend ever exists. |
| D20 | **Branch rules:** GitHub **rulesets** on `main` and `develop`: pull request required, required status checks `validate`, `web`, `android`, branch must be up to date before merging, no force pushes, no deletion, **0 required approvals**. `main` accepts PRs only from `develop` (release) or `hotfix/che-<id>-<desc>`; `develop` only from `feat/che-<id>-<desc>` (and `dependabot/*`), checked by the `validate` job (`tools/git/check-branch.sh`). PR titles need a `CHE-<n>` id. **Lefthook** local hooks: ESLint on staged files (pre-commit), `CHE-<n>: ` commit subjects (commit-msg), branch rules plus `turbo run typecheck test` (pre-push). | Rulesets are the real enforcement: they apply on GitHub whatever happens locally, and required checks block a red or stale branch from merging. Approvals stay at 0 because a solo developer can't approve their own PR, so requiring one would block every merge. Rulesets can't restrict the *source* branch of a PR, so the `validate` check does that. Lefthook catches the same mistakes in seconds on the laptop; it is a convenience (`LEFTHOOK=0` skips it), not a guarantee. | Classic branch protection (one rule per branch, less flexible, rulesets supersede it); Husky + lint-staged (two tools and Node-only; Lefthook is one fast binary with parallel jobs); hooks as the only enforcement (trivially skipped with `--no-verify`) |

- **Set up 2026-12-15:** [Personal Projects board](https://lukepadiachy.atlassian.net/jira/software/c/projects/CHE/boards/3/backlog) (board 3, filter 10002 `project in (CHE)`, swimlanes = Spaces, quick filter Checkzy).
- Rules live in the project [`CLAUDE.md`](../CLAUDE.md). The v1 ticket breakdown
  (12 tickets: 4 setup + 8 features, each with UI and logic, design deep links
  and "Test it" criteria) is in [`tickets.md`](./tickets.md).
- D20 sources: [Available rules for rulesets](https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-rulesets/available-rules-for-rulesets) ·
  [Lefthook configuration](https://lefthook.dev/configuration/)
- [Jira branch/commit linking](https://support.atlassian.com/jira-software-cloud/docs/reference-issues-in-your-development-work/) ·
  [Team- vs company-managed projects](https://support.atlassian.com/jira-software-cloud/docs/what-are-team-managed-and-company-managed-projects/)
