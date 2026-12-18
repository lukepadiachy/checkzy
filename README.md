<p align="center">
  <img src="docs/images/cover.png" alt="Checkzy: check where your money goes" width="100%">
</p>

<img src="docs/images/app-icon-512.png" alt="Checkzy app icon" width="96">

# checkzy

**Check where your money goes.** Checkzy is a South African personal-finance app.
Drop in your bank statement and it shows you:

- where your money actually went this payday cycle,
- which **debit orders and subscriptions** are quietly draining you (and which ones went up),
- how much you can safely spend each day until payday.

Your statements **never leave your phone**. There's no bank login, no server, and no tracking.
Even the optional AI runs on the device.

> **Status:** early development (v1 in progress). Reads Capitec and FNB statements; other banks follow.

---

## What it looks like

| Home | Subscriptions | After an import | Transactions |
|:---:|:---:|:---:|:---:|
| <img src="docs/design-screens/09-home-light.png" width="190" alt="Home dashboard"> | <img src="docs/design-screens/14-subscriptions-light.png" width="190" alt="Subscriptions and debit orders"> | <img src="docs/design-screens/07-import-result.png" width="190" alt="Import result"> | <img src="docs/design-screens/11-transactions.png" width="190" alt="Transactions list"> |

These are the v1 designs. All 19 screens, plus the app icon and splash screen, are in [`docs/design-screens/`](docs/design-screens).

<details>
<summary>The app running today (Android emulator)</summary>
<br>
<img src="docs/images/emulator-home.png" width="260" alt="Checkzy running on an Android emulator">
</details>

---

## Features (v1)

| | Feature | |
|---|---|---|
| 📄 | **Import a statement** | Pick a Capitec or FNB PDF, or share it straight from your bank's app |
| 🏠 | **Payday dashboard** | Safe to spend per day, where it went, top merchants, bank fees |
| 🔁 | **Subscription hunter** | Finds debit orders and subscriptions, flags price increases, duplicates and new charges |
| 🏷️ | **Smart categories** | Fix one transaction and every transaction at that shop follows |
| 🔐 | **Private by design** | Encrypted on the phone, no bank login, encrypted backups only you can open |
| ✨ | **On-device AI** *(v1.1)* | Tidies messy bank descriptions and writes a short summary, without leaving the phone |

---

## Get it running

You need a Mac or Linux machine with **Node 22**, **JDK 21** and the **Android SDK**. Android Studio is optional.

### 1. Install

```bash
git clone <this repo> checkzy && cd checkzy
corepack enable          # gives you the right pnpm version
pnpm install
```

### 2. See it in your browser (fastest)

```bash
pnpm dev                 # open http://localhost:5173
```

### 3. Run it on Android

```bash
# Java 21 for Android builds (falls back to Homebrew's JDK if macOS can't find one)
export JAVA_HOME="$(/usr/libexec/java_home -v 21 -F 2>/dev/null || echo /opt/homebrew/opt/openjdk@21/libexec/openjdk.jdk/Contents/Home)"

# Start an emulator (one-time create shown below), or plug in a phone with USB debugging on
emulator -avd checkzy &

pnpm android:run         # builds, installs and opens Checkzy on the device
```

<details>
<summary>Create the emulator (one time)</summary>

```bash
avdmanager create avd -n checkzy -d pixel_8 \
  -k "system-images;android-37.0;google_apis_playstore;arm64-v8a"
```
</details>

### 4. Check everything before a pull request

```bash
pnpm turbo run lint typecheck test build   # the same checks the PR's web job runs
```

---

## Everyday commands

| Command | What it does |
|---|---|
| `pnpm dev` | Runs the app in the browser with hot reload |
| `pnpm test` | Unit and component tests in every package |
| `pnpm lint` | ESLint, plus the architecture rules (dependency-cruiser) |
| `pnpm typecheck` | TypeScript checks in every package |
| `pnpm android:sync` | Builds the web app and copies it into the Android project |
| `pnpm android:build` | …and builds a debug APK (`apps/mobile/android/app/build/outputs/apk/debug/`) |
| `pnpm android:run` | …and installs and launches it on a phone or emulator |
| `pnpm --filter mobile exec cap run android -l --external` | Live reload on the phone |
| `VITE_CHECKZY_DEV_TOOLS=true pnpm android:build` | A test APK with **Developer tools** on Settings: load fake sample data (9 rows or 5 years, about 25 000 rows) and time the queries. Normal builds leave the tools out. `pnpm dev` always has them. |
| `pnpm --filter @checkzy/db db:generate` | Writes a new database migration after a change to `packages/db/src/schema.ts` |

---

## How it's built

```
apps/mobile          the app: React 19 + Vite + Capacitor 8 (Android first)
packages/core        the rules of the money: transactions, payday cycles, subscriptions (pure TypeScript)
packages/ui          colours, fonts, buttons and rand formatting (R1 240.50)
packages/…           statement parsers, categories, encrypted storage, on-device AI (filled in ticket by ticket)
docs/                idea, architecture, tickets and design screenshots
```

- **Clean architecture.** The core knows nothing about phones, databases or AI. Everything else plugs into it, and the build fails if that rule is broken.
- **Offline-first.** No network is needed to import, browse or analyse your money.
- **Stack.** TypeScript · React 19 · Vite · Tailwind v4 · TanStack Router/Query · Capacitor 8 · SQLite (SQLCipher) · LiteRT-LM + Gemma (on-device AI) · Vitest · Maestro.

The full reasoning behind every choice is in [`docs/architecture.md`](docs/architecture.md).

---

## Working on Checkzy

1. Pick a ticket from the Jira board (`CHE-123`).
2. Branch from `develop`: `feat/che-123-short-description` (ticket id in lowercase).
3. Commit with the ticket id: `CHE-123: what changed`.
4. Open a pull request into `develop` with the ticket id in the title. Three checks must pass: `validate` (branch and title rules), `web` (lint, typecheck, tests, build) and `android` (debug APK, downloadable from the run). The branch is deleted after merge.
5. `develop` goes to `main` through a release PR, and Bitrise ships `main` to Google Play's internal testing track.

`pnpm install` also sets up git hooks ([Lefthook](https://lefthook.dev)) that catch the same mistakes before they reach GitHub: ESLint on the files you commit, the `CHE-123: ` commit message format, and on push the branch name, typecheck and tests. `main` and `develop` can't be pushed to directly.

The project rules (stack, architecture, definition of done) live in [`CLAUDE.md`](CLAUDE.md).

---

## Docs

| | |
|---|---|
| [`docs/idea.md`](docs/idea.md) | The problem, who it's for, what makes it different |
| [`docs/architecture.md`](docs/architecture.md) | Tech decisions with reasons and sources |
| [`docs/tickets.md`](docs/tickets.md) | The v1 ticket breakdown |
| [`docs/design-prompt.md`](docs/design-prompt.md) | The brief used to design the screens |

<p align="center"><sub>Made in South Africa 🇿🇦</sub></p>
