# Checkzy: v1 ticket breakdown

> **Created in Jira on 2026-12-15. Jira is now the source of truth.** CHE-1 to CHE-10 are in sprint "Checkzy V1" and CHE-11 to CHE-12 (v1.1) are in the backlog, on the [Personal Projects board](https://lukepadiachy.atlassian.net/jira/software/c/projects/CHE/boards/3/backlog). Ticket ids below match Jira. Acceptance criteria in Jira are Gherkin, and the design screenshots are in `design-screens/`.

**12 tickets**: 4 setup tickets and 8 feature tickets. Each feature ticket covers
both the UI and the logic behind it. Design links open the exact screen
(`#artboard-…`) or play the flow (`#play-…`) on the
[design canvas](https://claude.ai/artifact/Puqq3QEdhCRSu9jnSgFBQk).
Ids are placeholders (CHE-1…). Jira assigns the real numbers.

Order = dependency order. Setup tickets 1–4 come first. After that, features
5–10 can mostly run in sequence, and 11–12 are v1.1.

---

## Setup

### CHE-1: Monorepo, Android shell and repo rules
- pnpm + Turborepo workspace with the package skeleton from `architecture.md` §5 (`apps/mobile`, `packages/core|statement-parsers|categorisation|db|ai|capacitor-ai|ui|config`).
- Capacitor 8 Android app that boots on the phone (JDK 21, SDK 24–36). `android/` committed.
- ESLint, typescript-eslint strict, Vitest, dependency-cruiser layer rules, project `CLAUDE.md`.
- GitHub repo with `main` + `develop`, branch protection, PRs only, auto-delete of merged branches.
- **Feature flags:** a typed local `flags.ts` (build-time env) to gate v1.1 work (AI, Ask).
- **Test it:** `pnpm turbo run lint typecheck test` passes. `cap run android` shows the placeholder screen on the phone. A deliberate `core → react` import fails CI.

### CHE-2: Bitrise CI/CD and Play internal testing
- Bitrise app connected to the repo. `pr` workflow (lint, test, build, debug APK) and `release` workflow (signed AAB to the Play **internal** track) as in `idea.md` §9, switched to pnpm/turbo.
- Upload keystore and Play service account stored as Bitrise secrets. Play Console app `za.co.checkzy.app` created.
- **Test it:** opening a PR runs the `pr` workflow green with a downloadable APK. Merging to `main` puts a build on the phone through the Play internal track.

### CHE-3: Design system and app shell
- `@checkzy/ui`: colour/type tokens in light and dark, buttons, chips, rows, cards, bottom sheet, progress steps, icon set, money formatting (`R1 240.50`).
- App shell: TanStack Router, bottom nav, Android back button (sheet → back → exit), dark mode following the system setting.
- Design: [Components & tokens](https://claude.ai/artifact/Puqq3QEdhCRSu9jnSgFBQk#artboard-Components) · [NavBar](https://claude.ai/artifact/Puqq3QEdhCRSu9jnSgFBQk#artboard-NavBar)
- **Test it:** a component test for each component's states. Moving between all 4 tabs and pressing the hardware back button behaves as specified on the phone. Contrast passes AA in both themes.

### CHE-4: Local data layer (encrypted SQLite)
- `@capacitor-community/sqlite` with SQLCipher (key in the Android Keystore) and Drizzle schema: statements, transactions, merchants, categories, rules, recurring charges, settings. drizzle-kit migrations. Repositories implementing the `core` ports.
- `allowBackup=false` + data-extraction rules.
- Includes the **SQLCipher spike** from the architecture (benchmark with 25k rows).
- **Test it:** repository tests run on the web driver. On the phone, the database file can't be read without the key, and a migration from v0 to v1 runs. Querying 25k rows stays under the agreed time.

---

## Features (UI + logic in each)

### CHE-5: Onboarding and payday setup
- Screens: [01 Welcome](https://claude.ai/artifact/Puqq3QEdhCRSu9jnSgFBQk#artboard-Main) · [02 Privacy](https://claude.ai/artifact/Puqq3QEdhCRSu9jnSgFBQk#artboard-Privacy) · [03 Payday](https://claude.ai/artifact/Puqq3QEdhCRSu9jnSgFBQk#artboard-Payday) · [04 First import](https://claude.ai/artifact/Puqq3QEdhCRSu9jnSgFBQk#artboard-FirstImport) · [▶ play flow](https://claude.ai/artifact/Puqq3QEdhCRSu9jnSgFBQk#play-Main)
- Logic: `PaydayCycle` domain (a set day, the last working day, or "it varies"), saved in settings. Onboarding shows only on first run.
- **Test it:** unit tests for cycle maths (month ends, 31st → 30-day months, last working day). Maestro flow: fresh install → pick the 25th → "Your cycle: 25 Nov → 24 Dec" → reach the import prompt. Relaunching skips onboarding.

### CHE-6: Import a Capitec statement
- Screens: [05 Import](https://claude.ai/artifact/Puqq3QEdhCRSu9jnSgFBQk#artboard-Import) · [06 Importing](https://claude.ai/artifact/Puqq3QEdhCRSu9jnSgFBQk#artboard-Importing) · [07 Result](https://claude.ai/artifact/Puqq3QEdhCRSu9jnSgFBQk#artboard-ImportResult) · [08 Errors](https://claude.ai/artifact/Puqq3QEdhCRSu9jnSgFBQk#artboard-ImportError)
- Logic: file picker and **"Share to Checkzy" from the Capitec app** (share target). pdfjs worker. `CapitecPdfParser` (includes the **parser spike**). Password-protected PDFs. Duplicate detection by statement fingerprint. Categorising with user rules + the South African merchant dictionary. Progress steps.
- **Test it:** parser unit tests against 3+ redacted real statements (exact row count and totals match the statement). Each error state can be reproduced (password, other bank's PDF, same file twice). Maestro: share a PDF into the app, see the result screen with the right transaction count.

### CHE-21: Import an FNB statement
- Logic: `FnbPdfParser` for FNB bank accounts (credit card statements have another layout and are refused). Same import flow, totals check and duplicate detection as CHE-6. FNB wording for merchants, categories and debit orders.
- **Test it:** parser unit tests against the synthetic `fnb-1-month.fake.pdf`. Maestro: import it, Home and Settings show it, the same file again is refused.

### CHE-22: All your banks in one view
- Logic: Home adds up every account; transfers between the user's own accounts aren't spending or income (rules in `architecture.md`). Transactions filters by account, subscriptions are found per account and flagged when two accounts pay the same merchant, Settings groups statements by account.
- **Test it:** unit tests for the transfer matching and the two-bank summary, component tests for each screen. Maestro: import `capitec-3-month.fake.pdf` and `fnb-own-transfer.fake.pdf`, check each screen, delete the Capitec statement.

### CHE-7: Home dashboard (payday cycle)
- Screens: [09 Home](https://claude.ai/artifact/Puqq3QEdhCRSu9jnSgFBQk#artboard-Home) · [09 Home dark](https://claude.ai/artifact/Puqq3QEdhCRSu9jnSgFBQk#artboard-HomeDark) · [10 Empty](https://claude.ai/artifact/Puqq3QEdhCRSu9jnSgFBQk#artboard-HomeEmpty)
- Logic: `ComputeCycleSummary`: income, spent, safe-to-spend per day, days to payday, category breakdown with change vs the last cycle, top merchants, Capitec fees for the cycle and quarter, subscriptions callout totals.
- **Test it:** unit tests with fixed data (e.g. income R18 450, spent R17 163, 9 days left → R143/day). Empty state shows before the first import. Numbers on Home match Transactions for the same cycle.
- *As built:* spending = money out that is not a bank fee (transfers and savings included), income = money in that is not a bank fee (statements don't mark own-account transfers); fees have their own card, as on 07 Import result. Days to payday count today (16 → 25 Dec is 9). Safe to spend a day rounds **down** to whole rands. Change vs last cycle rounds to whole percent; "New" when the last cycle had data but none in that category; no badge when the last cycle has no data at all. "Last 3 months" of fees = this cycle and the two before. Merchant names: `@checkzy/categorisation` `merchantName` (drop the type label, `(Card 1234)` and number tokens, known SA brand wins, else drop trailing branch/place words).

### CHE-8: Transactions and categories
- Screens: [11 Transactions](https://claude.ai/artifact/Puqq3QEdhCRSu9jnSgFBQk#artboard-Transactions) · [12 Detail](https://claude.ai/artifact/Puqq3QEdhCRSu9jnSgFBQk#artboard-TxDetail) · [13 Category picker](https://claude.ai/artifact/Puqq3QEdhCRSu9jnSgFBQk#artboard-CategoryPicker)
- Logic: list grouped by day (virtualised), search, filter chips including "Needs a category". Change a category. **"Apply to all <merchant>"** creates a user rule that also applies to future imports. "Categorised by" label (rule / AI / you).
- **Test it:** recategorising one Kwikspar transaction with "apply to all" updates all 7 and the next import too. Search finds by merchant and by amount. Scrolling 5k rows stays smooth on the phone.

### CHE-9: Subscriptions and debit order hunter
- Screens: [14 Subscriptions](https://claude.ai/artifact/Puqq3QEdhCRSu9jnSgFBQk#artboard-Subscriptions) · [14 dark](https://claude.ai/artifact/Puqq3QEdhCRSu9jnSgFBQk#artboard-SubscriptionsDark) · [15 Detail](https://claude.ai/artifact/Puqq3QEdhCRSu9jnSgFBQk#artboard-SubDetail)
- Logic: `DetectRecurring` (monthly ±3 days, amount tolerance, debit-order marker) with flags for **went up / possible duplicate / new / long-running**. Monthly and yearly totals. Price history. Mark as cancelled / ignore. **Reminder 2 days before the next charge** (local notification).
- **Test it:** unit tests for each flag using fixture histories (Virgin Active R629 → R689 shows "Went up R60"; 2 × Spotify on the same day shows "Possible duplicate"). The total equals the sum of active items. A reminder fires on the emulator with a shortened time.

### CHE-10: Settings, backup and delete-all
- Screens: [17 Settings](https://claude.ai/artifact/Puqq3QEdhCRSu9jnSgFBQk#artboard-Settings) · [19 Delete all data](https://claude.ai/artifact/Puqq3QEdhCRSu9jnSgFBQk#artboard-DeleteData)
- Logic: edit payday, list and delete imported statements, **encrypted backup export** (passphrase, AES-GCM) and restore, a 30-day backup nudge, delete everything (database, model files, settings), then back to onboarding.
- **Test it:** back up, delete all, restore, and the data is identical (row counts and totals). A wrong passphrase fails cleanly. After delete-all no files are left in app storage (checked with `adb shell run-as`).
- *As built:* backup format, crypto, delete-statement and delete-all rules are in [`architecture.md`](./architecture.md) "Backup, restore and delete (CHE-10)". Payday edits reuse the 03 picker (`PaydayPicker`). Backups are saved through Android's own Save dialog (SAF, no storage permission) and restored through the system picker. A statement's rows that another statement of the same account covers survive its deletion. The nudge appears after more than 30 days, or 30 days after the first import if never backed up. After Delete everything, the database file and key are replaced by a fresh empty database on the next open, because the start-up gate opens it to show Welcome. Not done: the 03 design's "It varies, I'll set it each month" option, because no design or ticket defines how a varying payday behaves (cycles, safe to spend, the monthly prompt). The Privacy row is information only; no privacy screen is designed. Restore lives in Settings, so after Delete all data the user onboards (3 taps) and then restores, which also restores the payday. Evidence: [`images/che-10/verification.md`](./images/che-10/verification.md).

### CHE-11: On-device AI (v1.1, behind the `ai` flag)
- Screens: [18 AI setup](https://claude.ai/artifact/Puqq3QEdhCRSu9jnSgFBQk#artboard-AiSetup) · AI summary card on [Home](https://claude.ai/artifact/Puqq3QEdhCRSu9jnSgFBQk#artboard-Home)
- Logic: `@checkzy/capacitor-ai` Kotlin plugin (LiteRT-LM, pinned): capability check, WorkManager download (Wi-Fi only, SHA-256, pause/resume, remove). **Embedding categoriser** step (EmbeddingGemma 2) and LLM fallback step. Cycle summary from pre-computed facts. Engine released when the app goes to the background. Includes the **LiteRT-LM spike** (load time, RAM, tokens/s on the phone).
- **Test it:** eval script on the Mac mini reaches ≥90% categorisation accuracy on the labelled set. The app still works with the model removed. On the phone, check the RAM drop after backgrounding and that downloads are blocked on mobile data.

### CHE-12: Ask your money (v1.1, behind the `ask` flag)
- Screens: [16 Ask](https://claude.ai/artifact/Puqq3QEdhCRSu9jnSgFBQk#artboard-Ask)
- Logic: question → LLM → **whitelisted query intent** (validated with Zod) → SQLite query → LLM writes the answer. "See transactions" deep-links to a filtered list. Suggestion chips.
- **Test it:** a fixed question set (petrol in October, biggest increase, Checkers spend) returns answers that match the SQL. Prompt-injection text inside a merchant name can't change the intent. With no model installed, the tab shows the AI setup prompt.

---

### Not separate tickets (on purpose)
- **E2E/Maestro, accessibility, dark mode, tests:** part of every ticket's definition of done (`CLAUDE.md`).
- **LaunchDarkly:** not used (see `CLAUDE.md` / CHE-1). The app has no backend or accounts, and a remote flag SDK would make network calls and send device context to a third party. That breaks the "nothing leaves your phone" promise and adds a cost for no v1 benefit. Local typed flags cover v1.1 gating. Revisit if Checkzy ever gets a backend.
