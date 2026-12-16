# Checkzy: project instructions

South African personal-finance app: import a bank statement PDF (Capitec first),
categorise spending, hunt subscriptions and debit orders, and track payday to
payday. Everything runs on the device; nothing is uploaded.

- Docs live in [`docs/`](./docs): [`idea.md`](./docs/idea.md) · [`architecture.md`](./docs/architecture.md) · [`tickets.md`](./docs/tickets.md) · [`design-prompt.md`](./docs/design-prompt.md) · design screenshots in [`docs/design-screens/`](./docs/design-screens)
- Designs (v1): https://claude.ai/artifact/Puqq3QEdhCRSu9jnSgFBQk (link one screen with `#artboard-<File>`, e.g. `#artboard-Home`)
- Jira: space **Checkzy** (key **CHE**, company-managed Scrum) on the [Personal Projects board](https://lukepadiachy.atlassian.net/jira/software/c/projects/CHE/boards/3/backlog) (filter `Personal Projects` id 10002, swimlanes by space, quick filter "Checkzy")

## Stack (overrides agent auto-detection)

Capacitor 8 (Android first) · React 19 + TypeScript (strict) + Vite · pnpm workspaces + Turborepo ·
Tailwind v4 + `@checkzy/ui` (Radix primitives) · TanStack Router + TanStack Query · Zustand (UI state only) ·
SQLite (`@capacitor-community/sqlite`, SQLCipher) + Drizzle · pdfjs-dist in a Web Worker ·
LiteRT-LM (Kotlin) in the `@checkzy/capacitor-ai` plugin, Gemma 4 E2B / Gemma 3 1B / EmbeddingGemma 2 ·
Vitest + React Testing Library · Maestro E2E · GitHub Actions (PR checks) + Bitrise (release only) · Lefthook git hooks.

## Which agent does what

- `mobile-dev`: Capacitor, `android/`, native plugins, on-device AI, build/release. Loads `capacitor-mobile`.
- `frontend-dev`: screens and components in `apps/mobile/src/features` and `packages/ui`.
- Pure TS packages (`core`, `statement-parsers`, `categorisation`, `db`): `typescript-developer` + `engineering-principles`.

## Repo layout

pnpm workspace + Turborepo (`pnpm-workspace.yaml`: `apps/*`, `packages/*`). Matches `docs/architecture.md` §5.

- `apps/mobile`: the only deployable. React 19 + Vite + Capacitor 8 (`za.co.checkzy.app`); `android/` is committed.
  `src/app/` holds the composition root (`container.ts`), `flags.ts`, providers, router and the Android back-button bridge; `src/features/<area>/` holds the screens.
- `packages/core`: domain (`Money` in integer cents), ports, use cases. Zero runtime dependencies.
- `packages/ui`: brand tokens (light + dark CSS variables mapped to a Tailwind v4 `@theme`), components, `formatRand`.
- `packages/config`: shared strict tsconfig, ESLint flat config (typescript-eslint strict type-checked), Vitest preset.
- Stubs filled by later tickets: `statement-parsers` (CHE-6), `categorisation` (CHE-6/CHE-8), `db` (CHE-4), `ai` and `capacitor-ai` (CHE-11).
- Root: `.dependency-cruiser.cjs` (layer rules), `turbo.json`, `lefthook.yml` (git hooks), `bitrise.yml` (release only).
- `.github/`: `workflows/pr.yml` (PR checks), `dependabot.yml`, `pull_request_template.md`. `tools/git/`: branch and commit-message rules used by the hooks and CI.

## Commands

Node 22 (`.nvmrc`); pnpm is pinned in `package.json` and provided by `corepack enable`.
Android builds need **JDK 21**: `export JAVA_HOME="$(/usr/libexec/java_home -v 21 -F 2>/dev/null || echo /opt/homebrew/opt/openjdk@21/libexec/openjdk.jdk/Contents/Home)"`.

| What | Command |
|---|---|
| Install (also installs the git hooks) | `pnpm install` |
| Dev server (browser) | `pnpm dev` (http://localhost:5173) |
| Tests | `pnpm test` |
| Lint (architecture rules + ESLint) | `pnpm lint` (arch rules only: `pnpm check:arch`) |
| Typecheck | `pnpm typecheck` |
| Everything CI runs | `pnpm turbo run lint typecheck test build` |
| Web build + `cap sync android` | `pnpm android:sync` |
| Debug APK | `pnpm android:build` (output: `apps/mobile/android/app/build/outputs/apk/debug/app-debug.apk`) |
| Run on phone/emulator | `pnpm android:run`, or live reload: `pnpm --filter mobile exec cap run android -l --external` |
| Maestro E2E (all flows) | `maestro --device emulator-5554 test apps/mobile/.maestro/` after `VITE_CHECKZY_DEV_TOOLS=true pnpm android:build`, installing the APK and pushing the fake fixture: see [`apps/mobile/.maestro/README.md`](./apps/mobile/.maestro/README.md) |

## Architecture rules (enforced by dependency-cruiser)

- `packages/core` has zero framework, Capacitor, Drizzle or pdfjs imports. Use cases depend on **ports**.
- Only `apps/mobile/src/app/container.ts` wires concrete adapters. Features never import `db` or `capacitor-ai` directly.
- Money is integer cents. Rand formatting lives in `@checkzy/ui` only (`R1 240.50`).
- No network in core flows. The only network call is the optional model download (HTTPS + SHA-256 check).
- Every native capability has a web/no-op fallback; the app must work with AI off.

## Git workflow

Branches: **`feature → develop → main`**.

- Branch **off `develop`** for every ticket, named `feat/{ticket-id}-{short-description}`.
  The ticket id is **lowercase**; the description is kebab-case.
  - ✅ `feat/che-123-import-capitec-statement`
  - ❌ `feat/CHE-123-import`, `feature/che-123`, `feat/che-123_import`
- Open the PR **into `develop`**. Follow the `pr-template` skill: include the ticket id in the PR title, use no emojis, and paste evidence from real local testing (device or emulator, plus test output).
- After merging into `develop`, **delete the feature branch** (locally and on the remote).
- `develop → main` only through a release PR (or a `hotfix/che-123-description` branch). `main` is what Bitrise ships to the Play internal track.
- Commit messages start with the uppercase ticket id: `CHE-123: parse Capitec transaction rows`.
- **PR checks** (GitHub Actions, `.github/workflows/pr.yml`) are required by the GitHub rulesets on `main` and `develop` (D20):
  `validate` (branch name for the target, `CHE-n` in the PR title), `web` (`turbo run lint typecheck test build`),
  `android` (`pnpm android:sync` + `assembleDebug`; the debug APK is attached to the run as `checkzy-debug-apk`).
  The branch must be up to date with its target; no force pushes; 0 approvals (solo dev).
- **Local hooks** (Lefthook, installed by `pnpm install`): pre-commit runs ESLint on staged TS/TSX files; commit-msg
  enforces `CHE-n: `; pre-push blocks pushes to `main`/`develop` and bad branch names, then runs `turbo run typecheck test`.
  Don't bypass them with `--no-verify`/`LEFTHOOK=0` except in an emergency; CI enforces the same rules anyway.
- Never commit real bank statements, keystores, `.env` files or model files. Parser fixtures are redacted.

## Feature flags

Local, typed, build-time flags in `apps/mobile/src/app/flags.ts` (`ai`, `ask` for v1.1). No LaunchDarkly or other remote flag SDK: it would add network calls and send device context to a third party, which breaks the on-device privacy promise.

## Definition of done (every ticket)

- Matches the linked design screens (light and dark where designed), with accessible labels and 48 dp touch targets.
- Unit tests for the logic, component tests for the screen states (loading, empty, error), and a Maestro flow for the ticket's main journey.
- `pnpm turbo run lint typecheck test` is green, and the change was verified on the Android phone or emulator (say which).
