# CHE-10 Settings, backup and delete-all: verification

Emulator `emulator-5554` (AVD `checkzy`, API 37, 1080 x 2400), debug build with developer tools
(`VITE_CHECKZY_DEV_TOOLS=true pnpm android:build`), phone date Wed 16 Dec 2026. Not verified on a real phone (R5CY513AMFX is
unauthorised). **All data is synthetic**: the committed `capitec-3-month.fake.pdf` fixture (Sep to Nov 2026, 111 rows) and,
for the reminder, the developer tools. The passphrase is the obvious test one, `correct horse battery staple test`, and the
password fields mask it in every screenshot. No real statement was opened, copied or pushed. Storage was checked with
`run-as` file counts, sizes, inodes and hash comparisons (reported only as "changed" or "same"), never contents.

## Commands and results

```
CHECKZY_REAL_STATEMENT=/nonexistent pnpm turbo run lint typecheck test build --env-mode=loose --force
  core 322 passed · db 103 passed · mobile 298 passed (8 skipped: the real-statement local test) · ui 93 · categorisation 78 · statement-parsers 42
  check:arch: no dependency violations (343 modules) · Tasks: 20 successful, 20 total
(cd apps/mobile/android && ./gradlew testDebugUnitTest)   BUILD SUCCESSFUL: BackupFilePolicyTest 5, SharedPdfPolicyTest 6, ExampleUnitTest 1, 0 failures
VITE_CHECKZY_DEV_TOOLS=true pnpm android:build            BUILD SUCCESSFUL
maestro --device emulator-5554 test apps/mobile/.maestro/  every flow passed (output below)
adb logcat during the runs: no FATAL EXCEPTION from za.co.checkzy.app
```

Merged manifest permissions are unchanged from CHE-9: INTERNET, POST_NOTIFICATIONS, RECEIVE_BOOT_COMPLETED, WAKE_LOCK
(plus the AndroidX-internal DYNAMIC_RECEIVER_NOT_EXPORTED_PERMISSION). The backup needs **no storage permission**: Android's
Save dialog (Storage Access Framework) grants access to the one file the user picks.

New tests: core `backup-file.test.ts` (envelope layout, round trip, not-a-backup, newer version, truncated, KDF cost
bounds, bad KDF id and nonce), `backup-data.test.ts` (every table round trips, newer and unknown data versions,
fractional cents, bad dates, unknown status and source, missing table, dangling category and statement), `passphrase.test.ts`,
`backup-reminder.test.ts` (today, 30 vs 31 days, never backed up, no data), `backup.test.ts` (PBKDF2 600k, dated name,
weak passphrase, cancelled save, fresh salt and nonce, restore in one write, wrong passphrase, stale and forged checksum,
truncated, PDF), `delete-all-data.test.ts`. Db `statement-removal.test.ts` (overlap kept and moved, other account not
kept, rules and choices kept, unknown id) and `backup-data-store.test.ts` (export, export -> erase -> restore equality
with totals, bad row rolls back, erase gives a fresh database). App `web-crypto-cipher.test.ts` (real PBKDF2 + AES-GCM,
wrong passphrase, AAD and ciphertext tamper, NFC), `backup-file-saver.test.ts`, `statement-share.test.ts` (cache eraser),
`backup-restore.test.ts` (real fixtures, real crypto, real SQLite: back up -> delete all -> restore gives identical rows,
statements, rules, choices, settings and Home summary; wrong passphrase changes nothing; the file has no readable text;
overlapping statements in both import orders), `Settings.test.tsx` (14 screen tests), `settings-text.test.ts`, and ui
`ConfirmDialog.test.tsx` and `formatMonthRange`.

## Acceptance criteria

| # | Criterion | Evidence |
|---|---|---|
| - | 17 Settings matches the design, light and dark | [01-settings-light.png](01-settings-light.png), [02-settings-dark.png](02-settings-dark.png). The On-device AI row is hidden while the `ai` flag is off (Maestro `assertNotVisible`, `Settings.test.tsx`) |
| 1 | Payday 25th -> 1st; Home shows the cycle from the 1st | Before: [03-home-payday-25th.png](03-home-payday-25th.png) (25 Nov -> 24 Dec). Picker (the 03 picker, shared): [04-payday-change-to-1st.png](04-payday-change-to-1st.png) ("Your cycle: 1 Dec -> 31 Dec"). After: [05-home-cycle-from-1st.png](05-home-cycle-from-1st.png) (1 Dec -> 31 Dec, "payday on the 1st"). The fixture ends in November, so the December cycle has no spending yet. Tests: `Settings.test.tsx` "changing payday ... moves Home", Maestro. "It varies" was not added: see decisions |
| 2 | Delete one statement (bin + confirm): its rows leave Home, Transactions and Subscriptions; overlaps survive; rules and choices stay; reminders resync | [17-statement-delete-confirm.png](17-statement-delete-confirm.png), [18-statement-deleted.png](18-statement-deleted.png) ("Statement deleted. 111 transactions removed."), [19-home-after-statement-delete.png](19-home-after-statement-delete.png), [20-transactions-after-statement-delete.png](20-transactions-after-statement-delete.png), [21-subscriptions-after-statement-delete.png](21-subscriptions-after-statement-delete.png). The overlap rule (rows another statement of the same account covers move to it) is in `docs/architecture.md`. Tests: db `statement-removal.test.ts`, `backup-restore.test.ts` (October and 3-month fixtures, both orders), `Settings.test.tsx` (Cancel keeps it, reminders rescheduled) |
| 3 | Back up: passphrase twice (rule stated) -> SAF Save -> "Last backup: today" | [06-backup-passphrase.png](06-backup-passphrase.png) (rule "At least 12 characters. A few random words work well.", masked), [07-saf-save-dialog.png](07-saf-save-dialog.png) (Android's Save dialog, suggested name `checkzy-backup-2026-12-16.checkzy`), [08-last-backup-today.png](08-last-backup-today.png). The saved file is 31 388 bytes and starts with `CHECKZY` (`adb shell head -c 7`). Format and crypto: `docs/architecture.md` "Backup file format, v1" |
| 4 | Restore after delete-all brings everything back; Home shows the same totals | Pick: [12-restore-file-pick.png](12-restore-file-pick.png). After restore: [14-home-after-restore.png](14-home-after-restore.png) shows the same numbers as before the wipe ([05](05-home-cycle-from-1st.png): R7 748.00/mo in debit orders, R102.50 fees over 3 months, cycle 1 Dec -> 31 Dec). [15-settings-after-restore.png](15-settings-after-restore.png) shows payday 1st, Capitec · Sep -> Nov 2026 with 111 transactions, and "Last backup: today". Exact equality (every row, statement, rule, choice, setting and the Home summary): `backup-restore.test.ts`. One transaction: db "is all or nothing". Version handling: newer refused, older upgraded in core |
| 5 | Wrong passphrase -> "That passphrase is wrong", nothing changes; tampered, corrupt and not-a-backup files are explained | [13-restore-wrong-passphrase.png](13-restore-wrong-passphrase.png) ("That passphrase is wrong. Nothing was changed."; the phone still shows its empty post-wipe state). Tests: core flipped byte -> "damaged", forged checksum -> GCM refuses, truncated -> "damaged", PDF -> "not-a-backup"; `Settings.test.tsx` not-a-backup, wrong passphrase, damaged, each leaving the rows unchanged |
| 6 | Backup reminder after 30 days | [16-backup-reminder.png](16-backup-reminder.png) (amber card, "Last backup: 45 days ago", "Time for a fresh backup..."). Rule: more than 30 days, or 30 days after the first import still on the phone if never backed up, never without data. Tests: `backup-reminder.test.ts`, `Settings.test.tsx` |
| 7 | Delete all: shows what goes and that it can't be undone; Cancel keeps everything | [09-delete-all-confirm-light.png](09-delete-all-confirm-light.png), [10-delete-all-confirm-dark.png](10-delete-all-confirm-dark.png): "This removes 111 transactions, 1 imported statement, your categories and settings from this phone. It can't be undone, because we don't have a copy." Cancel keeps the statement (Maestro, `Settings.test.tsx`) |
| 8 | Delete everything removes all data -> Welcome; reopening starts onboarding fresh | [11-welcome-after-delete.png](11-welcome-after-delete.png). Maestro also force-stops and relaunches, then expects Welcome. `run-as` before and after (counts and fingerprints only): database `checkzySQLite.db` inode 574099, 147 456 bytes -> inode 574123, 94 208 bytes (a new file holding only schema and categories, created when the start-up gate reopens the database); database contents **changed**; Keystore-wrapped key file `sqlite_encrypted_shared_prefs.xml` **changed** (new key); `cache/shared-statements` 0 copies; a reminder turned on just before was cancelled (`dumpsys alarm` TimedNotificationPublisher 11 -> 10, `NOTIFICATION_STORE.xml` emptied to 65 bytes). The other 10 alarms are orphans from earlier `clearState` test runs, which Android's "clear data" leaves behind and the plugin no longer knows about (see open items). Tests: `delete-all-data.test.ts` (reminders before erase), db "erasing the database", `Settings.test.tsx` (reminders cleared, data gone, restart called) |
| 9 | "Back up first" in the delete confirmation starts the backup flow | Link in [09](09-delete-all-confirm-light.png). Maestro taps it and expects "Back up your data"; `Settings.test.tsx` "Back up first" |

## Maestro (Maestro 2.14.0, emulator-5554, dev-tools debug build)

The system Save and Open dialogs are native DocumentsUI views, so the flow drives them directly (`SAVE`, the newest
`checkzy-backup-*` file); no adb-assisted step was needed.

```text
== maestro --device emulator-5554 test apps/mobile/.maestro/
[Passed] che-10-settings (2m 29s)
[Passed] che-7-home (32s)
[Passed] che-5-onboarding (15s)
[Passed] che-9-subscriptions (36s)
[Passed] che-4-category-survives-restart (33s)
[Passed] che-6-import-statement (21s)
[Passed] che-8-transactions (1m 36s)
7/7 Flows Passed in 6m 23s
```
