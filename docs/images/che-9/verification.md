# CHE-9 Subscriptions and debit order hunter: verification

Emulator `emulator-5554` (AVD `checkzy`, API 37, 1080 x 2400), debug build with developer tools
(`VITE_CHECKZY_DEV_TOOLS=true pnpm android:build`), phone date Wed 16 Dec 2026, payday the 25th (cycle 25 Nov to 24 Dec).
Not verified on a real phone (R5CY513AMFX is unauthorised). **All data is synthetic**: the dev tools' "Load Subscriptions
sample" (`apps/mobile/src/app/dev/subscriptions-sample.ts`, invented rows in Capitec's format with the ticket's examples) and,
for the Maestro flow, the committed `capitec-3-month.fake.pdf` fixture. No real statement was opened, copied or pushed.

## Commands and results

```
CHECKZY_REAL_STATEMENT=/nonexistent pnpm turbo run lint typecheck test build --env-mode=loose --force
  core 279 passed · db 93 passed · mobile 261 passed (8 skipped: the real-statement local test) · ui 89 · categorisation 78 · statement-parsers 42
  check:arch: no dependency violations (304 modules) · Tasks: 20 successful, 20 total
(cd apps/mobile/android && ./gradlew testDebugUnitTest)   BUILD SUCCESSFUL (no new native code)
pnpm android:build                                        BUILD SUCCESSFUL; cap sync lists @capacitor/local-notifications@8.3.1
maestro --device emulator-5554 test apps/mobile/.maestro/che-9-subscriptions.yaml   passed (output below)
adb logcat during the runs: no FATAL EXCEPTION from za.co.checkzy.app
```

Merged manifest permissions after the change: INTERNET, RECEIVE_BOOT_COMPLETED, WAKE_LOCK, POST_NOTIFICATIONS (plus the
AndroidX-internal DYNAMIC_RECEIVER_NOT_EXPORTED_PERMISSION). `SCHEDULE_EXACT_ALARM` (declared by the plugin) is removed.

## Acceptance criteria

| # | Criterion | Evidence |
|---|---|---|
| 1 | Totals: monthly, yearly, "N active"; monthly = sum of active items (weekly x 52 / 12, yearly / 12) | [01-list-light.png](01-list-light.png): R2 213.98, R26 567.76 a year · 9 active (689 + 139.98 + 59 + 99 + 199 + 479 + 399 + 150). Tests: `subscriptions.test.ts` "monthly total is the sum of active items", "normalising other cadences to a month"; `Subscriptions.test.tsx` totals |
| 2 | Needs attention labels: Went up R60, Possible duplicate, New this month, Check it | [01-list-light.png](01-list-light.png), dark [03-list-dark.png](03-list-dark.png), [04-list-dark-lower.png](04-list-dark-lower.png). Rules in `docs/architecture.md` "Recurring detection rules (CHE-9)". Tests: `recurring.test.ts` "the ticket's examples", flag negatives; `Subscriptions.test.tsx` "four labels" |
| 3 | One-off purchases are not subscriptions (Checkers often, varying amounts) | Checkers is in the sample every 4 days and absent from [01](01-list-light.png)/[02](02-list-active-and-cancelled-light.png); no badge on it in [14](14-transactions-recurring-badge.png). Tests: `recurring.test.ts` Checkers, big monthly shop, cash withdrawals, savings round-up, erratic fuel; annual, weekly, skipped month, two missed months, Easter shift, 31st anchor, determinism |
| 4 | Detail: price history (6 months), every charge, reasons, next expected charge | [05-detail-top.png](05-detail-top.png) (next expected 1 Jan, ▲ R60 since Nov, Jul to Dec bars, reasons), [06-detail-bottom.png](06-detail-bottom.png) (six charges incl. Sat 1 Aug run on Mon 3 Aug, Sun 1 Nov on Mon 2 Nov) |
| 5 | Mark as cancelled moves it to "Cancelled or ignored"; monthly total drops by its amount; persisted | [15-detail-cancelled.png](15-detail-cancelled.png), [17-totals-after-cancel.png](17-totals-after-cancel.png) (R2 213.98 to R1 524.98, 8 active: exactly R689), [16-list-after-cancel.png](16-list-after-cancel.png). Planet Fitness is a seeded cancelled state ([02](02-list-active-and-cancelled-light.png)). Tests: db `subscriptions.test.ts` (save, survives reopen, CHECK constraint), `Subscriptions.test.tsx` cancel and "survives a restart", Maestro (R7 748.00 to R7 549.00) |
| 6 | Ignore removes from active list and totals; restore from "Cancelled or ignored" | [19-list-after-ignore.png](19-list-after-ignore.png) (Netflix ignored, 8 active), [18-list-after-restore.png](18-list-after-restore.png) (back to 9 active, R26 567.76). Tests: `Subscriptions.test.tsx` ignore/restore; Maestro restore |
| 7 | Reminder 2 days before the next charge; POST_NOTIFICATIONS asked only on toggle; denial explained; tap opens detail; inexact; rescheduled; cancelled; web no-op | Prompt only on toggle [07-permission-prompt.png](07-permission-prompt.png); "Don't allow" [08-permission-denied.png](08-permission-denied.png) (stays off, explains Settings path); allowed [09-reminder-on.png](09-reminder-on.png) ("notification on 30 Dec"). `dumpsys alarm`: `RTC_WAKEUP origWhen=2026-12-30 09:00:00.000 window=+1h0m0s0ms` (inexact) for the 1 Jan charge; gone after Mark as cancelled, back after Restore. Dev-only 10-second test reminder in the shade [10-notification-in-shade.png](10-notification-in-shade.png); tapped from the background [11](11-detail-opened-from-notification.png) and after the process was killed (cold start) [12](12-detail-opened-cold-from-notification.png); Android back then lands on the list [22](22-back-from-notification-lands-on-list.png). Tests: core `subscription-hunter.test.ts` (permission flows, cancel cancels), `subscriptions.test.ts` (30 Dec 09:00, roll-over), adapter test (inexact, channel, cancel-then-schedule, tap id, web fallback), `Subscriptions.test.tsx` (granted, denied without a second prompt, browser disabled, tap opens detail), `back-button.test.ts` (go up) |
| 8 | Wired into CHE-6/7/8: Home callout, Recurring badge, import count and 07 card | Home [13-home-callout.png](13-home-callout.png) (R2 213.98/mo · 1 went up · 1 possible duplicate · 1 new, opens Subscriptions); Transactions [14-transactions-recurring-badge.png](14-transactions-recurring-badge.png); 07 card [23-import-result-debit-order-card.png](23-import-result-debit-order-card.png) (5 found, R7 748.00/month, R92 976.00 a year, See them). The 06 "Checking for subscriptions" step shows "Looking for debit orders", then "N found"; it lasts well under a second on the emulator, so it is covered by `ImportingScreen.test.tsx` and `import-statement.test.ts` rather than a screenshot |
| 9 | Recompute after each import; persist or compute on read, by 5 000-row performance | Computed on read, cached per SQLite `total_changes()` revision, day and payday. Emulator: 5 000 rows (4 543 money out): read 65.2 ms first / 35.3 ms median, DetectRecurring 11.4 / 9.4 ms [20](20-detection-timing-5000-rows.png). 25 000 rows (10 012 in the 800-day window): read 86.6 / 74.8 ms, detect 24.1 / 19.0 ms [21](21-detection-timing-5-years.png). Tests: hunter "detects once per revision", db "revision moves on after every write" |

Light and dark: list in both ([01](01-list-light.png)/[02](02-list-active-and-cancelled-light.png), [03](03-list-dark.png)/[04](04-list-dark-lower.png)); detail designed in light only.

## Maestro: `apps/mobile/.maestro/che-9-subscriptions.yaml` (Maestro 2.14.0, emulator-5554)

Pushed first: `adb -s emulator-5554 push packages/statement-parsers/fixtures/capitec-3-month.fake.pdf /sdcard/Download/`.
`launchApp` sets `permissions: notifications: unset` so the real Android 13+ prompt appears and is answered with Allow.

```
Running on checkzy
 > Flow che-9-subscriptions
Launch app "za.co.checkzy.app" with clear state... COMPLETED
Tap on "Get started"... COMPLETED
Tap on "Sounds good"... COMPLETED
Tap on "Continue"... COMPLETED
Tap on "Skip for now"... COMPLETED
Tap on "Import statement"... COMPLETED
Tap on "Browse files"... COMPLETED
Tap on "capitec-3-month.fake.pdf"... COMPLETED
Assert that "Sharp, all imported." is visible... COMPLETED
Assert that "We found 5 debit orders and subscriptions" is visible... COMPLETED
Assert that "R7 748.00/month" is visible... COMPLETED
Tap on "See them"... COMPLETED
Assert that "R7 748.00" is visible... COMPLETED
Assert that "R92 976.00 a year · 5 active" is visible... COMPLETED
Assert that "Active · 5" is visible... COMPLETED
Tap on "Sampleflix.*"... COMPLETED
Assert that "Why we think it's recurring" is visible... COMPLETED
Assert that "Marked as a recurring card payment on your statement" is visible... COMPLETED
Scrolling DOWN until "Mark as cancelled" is visible with speed 40, visibility percentage 100%, timeout 20000 ms, with centering disabled... COMPLETED
Tap on "Mark as cancelled"... COMPLETED
Assert that "Restore to active" is visible... COMPLETED
Tap on "Subscriptions"... COMPLETED
Assert that "R7 549.00" is visible... COMPLETED
Assert that "R90 588.00 a year · 4 active" is visible... COMPLETED
Scrolling DOWN until "Cancelled or ignored · 1" is visible with speed 40, visibility percentage 100%, timeout 20000 ms, with centering disabled... COMPLETED
Tap on "Sampleflix.*Cancelled.*"... COMPLETED
Scrolling DOWN until "Restore to active" is visible with speed 40, visibility percentage 100%, timeout 20000 ms, with centering disabled... COMPLETED
Tap on "Restore to active"... COMPLETED
Assert that "Mark as cancelled" is visible... COMPLETED
Scrolling DOWN until "Remind me 2 days before the next charge" is visible with speed 40, visibility percentage 100%, timeout 20000 ms, with centering disabled... COMPLETED
Tap on "Remind me 2 days before the next charge"... COMPLETED
Tap on "Allow"... COMPLETED
Assert that "You'll get a notification on 1 Jan, on your phone only." is visible... COMPLETED
Tap on "Subscriptions"... COMPLETED
Assert that "R7 748.00" is visible... COMPLETED
```

## Screenshots (all synthetic data, resized with `sips -Z 640`)

| File | Shows |
|---|---|
| 01-list-light.png | 14 Subscriptions, light: totals and Needs attention |
| 02-list-active-and-cancelled-light.png | Active · 4 and Cancelled or ignored · 1 (Planet Fitness) |
| 03-list-dark.png, 04-list-dark-lower.png | 14 Subscriptions, dark |
| 05-detail-top.png, 06-detail-bottom.png | 15 detail: price, history, reasons, charges, reminder, actions |
| 07-permission-prompt.png | Android notification prompt, only after the toggle |
| 08-permission-denied.png | Refused: toggle off, explanation |
| 09-reminder-on.png | Allowed: reminder on, "notification on 30 Dec" |
| 10-notification-in-shade.png | The reminder in the notification shade (dev-only 10-second test) |
| 11-detail-opened-from-notification.png | Tapped from the background: Virgin Active detail |
| 12-detail-opened-cold-from-notification.png | Tapped after the app process was killed: detail |
| 13-home-callout.png | Home callout with real detection |
| 14-transactions-recurring-badge.png | Recurring badge on Showmax and Spotify, not on Checkers |
| 15-detail-cancelled.png | After Mark as cancelled: Restore to active |
| 16-list-after-cancel.png | Virgin Active in Cancelled or ignored |
| 17-totals-after-cancel.png | R1 524.98 · 8 active |
| 18-list-after-restore.png | Restored: R2 213.98 · 9 active |
| 19-list-after-ignore.png | Netflix ignored |
| 20-detection-timing-5000-rows.png, 21-detection-timing-5-years.png | Dev tools: detection timings |
| 22-back-from-notification-lands-on-list.png | Android back from a notification-opened detail: the list |
| 23-import-result-debit-order-card.png | 07 Import result with the debit-order card |

## Known differences from the designs

- Merchant initials reuse CHE-7's `merchantInitials` ("Ne", "Vo", "Sh", "Ab"); the design shows "Nf", "Vc", "Sm", "Ap".
- "make up N% of it" names the three biggest by monthly cost (Virgin Active, DStv, Vodacom: 71%); the design's sentence names Netflix instead of Vodacom.
- Vodacom's row says "Debit order" (the statement's marker), not "Contract": the statement has no contract label.
- 07's "See them" uses the existing amber `highlight` button; the design's is near-black.
- The detail screen sits inside the tab shell (bottom nav visible), like every other screen.
- Dark-mode status-bar icons are dim; that comes from the existing app shell (CHE-3), not this ticket.
