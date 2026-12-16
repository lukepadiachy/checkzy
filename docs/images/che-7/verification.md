# CHE-7 Home dashboard: verification

Emulator `emulator-5554` (AVD `checkzy`), debug build with developer tools
(`VITE_CHECKZY_DEV_TOOLS=true pnpm android:build`). The emulator's date was Wednesday
16 December 2026, the ticket's own example date, so the device clock was not changed.
Data: **synthetic only**, loaded with Settings > Developer tools > "Load Home sample"
(`apps/mobile/src/app/dev/home-sample.ts`, three payday cycles relative to today). No
statement PDF was pushed to the device. Screenshots resized with `sips -Z 640`.

| # | Acceptance criterion | Evidence |
|---|---|---|
| 1 | Empty Home before any import: "Nothing to check yet", and "Import statement" opens Import | Emulator: [01-empty-light.png](01-empty-light.png), [02-empty-import-opens.png](02-empty-import-opens.png). Test: `Home.test.tsx` "Home: empty before the first import" |
| 2 | Safe to spend: payday 25th, 16 Dec, R18 450.00 in, R17 163.00 spent: "25 Nov → 24 Dec", "9 days to payday", "R1 287.00 left until payday", "R143/day" | Emulator: [03-populated-light.png](03-populated-light.png). Tests: `safe-to-spend.test.ts` (exact R143 and non-exact cases), `compute-cycle-summary.test.ts`, `Home.test.tsx` "populated" |
| 3 | Spent more than came in: "R0/day" and by how much | Emulator: [07-over-budget-light.png](07-over-budget-light.png) ("R0/day", "R1 201.50 over"). Tests: `safe-to-spend.test.ts`, `Home.test.tsx` "spent more than came in" |
| 4 | Where it went: top 5 categories plus Other, adding up to total spending, each with change vs last cycle ("▲ 38%") | Emulator: [03-populated-light.png](03-populated-light.png), [04-sections-light.png](04-sections-light.png) (▲ 3%, ▲ 38%, ▼ 18%; R5 200 + R4 120 + R2 214 + R2 140 + R1 640 + R1 849 = R17 163). Tests: `spending-breakdown.test.ts` (incl. "New" and sums), `home-text.test.ts` |
| 5 | Top merchants: 5 biggest by amount, times paid; names normalised from Capitec descriptions | Emulator: [04-sections-light.png](04-sections-light.png). Tests: `merchant-names.test.ts` (synthetic descriptions), `spending-breakdown.test.ts` "topMerchants", `Home.test.tsx` |
| 6 | Bank fees card: fees this cycle and total for the last 3 months | Emulator: [04-sections-light.png](04-sections-light.png) (R27.50; R82.50 over the last 3 months). Tests: `compute-cycle-summary.test.ts`, `Home.test.tsx` |
| 7 | Subscriptions callout only when the recurring summary is non-empty; links to Subscriptions | Emulator: hidden (CHE-9 adapter returns nothing) on every screenshot. Tests: `Home.test.tsx` "subscriptions callout" with a fake source (shown + navigates; hidden when empty), `compute-cycle-summary.test.ts` |
| 8 | Home agrees with Transactions for a cycle | Test: `home-agrees-with-transactions.test.ts` (a year of synthetic rows, every Transactions page, two cycles). Both use `isSpending` from core |
| 9 | A new cycle starts on payday (25 Dec → "25 Dec → 24 Jan"); recomputed on resume and at midnight | Tests: `safe-to-spend.test.ts` "cycle rollover", `compute-cycle-summary.test.ts` "rolls over on payday", `Home.test.tsx` "moves to the new cycle when the app comes back after midnight" (visibilitychange, no remount), `today.test.ts` (midnight timer). Not repeated on the emulator to avoid changing the device clock |
| 10 | Dark mode matches 09 Home dark | Emulator: [05-populated-dark.png](05-populated-dark.png), [06-sections-dark.png](06-sections-dark.png) |
| 11 | AI "This cycle, in short" card is not shown (CHE-11) | Every populated screenshot; `Home.test.tsx` asserts it is absent |

Each screenshot was checked by eye: only synthetic rows ("Sample ..." names and the sample's
brand labels) appear; nothing from a real statement.

## Commands

```
CHECKZY_REAL_STATEMENT=/nonexistent pnpm turbo run lint typecheck test build --env-mode=loose
Tasks: 20 successful, 20 total
core 156 · categorisation 71 · ui 85 · db 55 · statement-parsers 42 · mobile 175 passed (8 skipped: the local real-statement check, kept off)
```

Maestro: `apps/mobile/.maestro/che-7-home.yaml` is written but not run (Maestro is not installed).
