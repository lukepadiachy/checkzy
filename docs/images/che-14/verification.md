# CHE-14 Home: old-statement hint: verification

Emulator `emulator-5554` (AVD `checkzy`, Android emulator, not a real phone), debug build with developer tools
(`VITE_CHECKZY_DEV_TOOLS=true pnpm android:build`). The emulator's date was Thursday 17 December 2026 (payday the
25th, cycle 25 Nov → 24 Dec), so the device clock was not changed. Data: **synthetic only**: the
`capitec-3-month.fake.pdf` fixture (1 Sep → 30 Nov 2026) from Downloads, and Settings > Developer tools >
"Load sample statement ending today" (`apps/mobile/src/app/dev/statement-sample.ts`). No real statement was on the
device. Screenshots resized with `sips -Z 640`; each was checked by eye and shows only synthetic rows.

## Rule

- Hint when the newest statement (largest `periodEnd`) ends **more than 1 day before today**; ending today or
  yesterday is current, since banks often only offer a statement up to yesterday.
- No hint for rows without any statement (developer-tools samples), and none on the empty Home.
- The year is added when the statement is from another year ("31 Dec 2025").

| # | Acceptance criterion | Evidence |
|---|---|---|
| 1 | Payday 25th, today 16 Dec, newest statement ends 30 Nov: "Your statement ends 30 Nov. Import a newer one for this cycle's full picture." with Import statement that opens Import | Emulator (17 Dec): [01-hint-light.png](01-hint-light.png), [02-hint-dark.png](02-hint-dark.png), [03-import-from-hint.png](03-import-from-hint.png). Tests: `statement-freshness.test.ts`, `compute-cycle-summary.test.ts` "the ticket example", `StaleStatementHint.test.tsx` (16 Dec, opens `/import`) |
| 2 | Newest statement ends today or yesterday: no hint | Emulator: [04-after-newer-statement.png](04-after-newer-statement.png) (statement ending today). Tests: `statement-freshness.test.ts` (today, yesterday, two days before), `StaleStatementHint.test.tsx` (3-month fake on 30 Nov and on 1 Dec) |
| 3 | Hint showing, then a statement ending today: hint gone without restarting | Emulator: hint on [01](01-hint-light.png), then "Load sample statement ending today", back to Home: [04](04-after-newer-statement.png), same app session. Test: `StaleStatementHint.test.tsx` "goes away after importing a statement that ends today" (October fake, then the 3-month fake through the hint's button, `staleTime: Infinity` so only invalidation can refresh it) |
| - | Edge cases: sample rows with no statement, empty Home | Tests: `compute-cycle-summary.test.ts`, `StaleStatementHint.test.tsx` "developer-tools sample rows" |
| - | Light and dark, accessible label, 48 dp | Amber `Card tone="callout"` as the CHE-10 backup reminder; `role="region"` labelled by its heading; the button is the shared 48 dp `Button` |

## Commands

```
CHECKZY_REAL_STATEMENT=/nonexistent pnpm turbo run lint typecheck test build --env-mode=loose
Tasks: 20 successful, 20 total
core 336 · categorisation 78 · ui 93 · db 103 · statement-parsers 42 · mobile 306 passed (8 skipped: the local real-statement check, kept off)
```

## Maestro

Maestro 2.14.0, `emulator-5554`, dev-tools debug build of `feat/che-14-stale-statement-hint`, 17 Dec 2026, light mode,
starting with only `capitec-3-month.fake.pdf` in Downloads:

```text
[Passed] che-10-settings (2m 15s)
[Passed] che-7-home (33s)
[Passed] che-5-onboarding (14s)
[Passed] che-14-stale-hint (36s)
[Passed] che-9-subscriptions (35s)
[Passed] che-4-category-survives-restart (32s)
[Passed] che-6-import-statement (22s)
[Passed] che-8-transactions (1m 38s)
8/8 Flows Passed in 6m 46s
```

The first full run failed che-8 ("Loaded 5000 rows" not visible): the new developer-tools button made the panel
taller, so with the page scrolled to its end the result line above the buttons was off-screen. che-8 now scrolls back
up to the result (as che-14 does), and the new button sits last in the panel.
