# Maestro flows

One flow per ticket's main journey, run against the Android emulator. Maestro reads the WebView through
Android accessibility, so selectors are visible text and accessibility labels.

| Flow | Journey | Data it uses |
|---|---|---|
| `che-4-category-survives-restart.yaml` | Change a category, restart, it is still there | Developer tools "Load sample rows" |
| `che-5-onboarding.yaml` | Welcome, privacy, payday, skip import, relaunch, Settings shows the payday | None |
| `che-6-import-statement.yaml` | Import the 3-month fake, Home shows it, the same file again is refused | `capitec-3-month.fake.pdf` in Downloads |
| `che-7-home.yaml` | Empty Home, then the dashboard and the over-budget state | Developer tools "Load Home sample" |
| `che-8-transactions.yaml` | Search, Needs a category, change and apply to all, 5,000-row fling | Developer tools "Load Transactions sample" |
| `che-9-subscriptions.yaml` | Import, debit-order card, cancel and restore, reminder permission | `capitec-3-month.fake.pdf` in Downloads |
| `che-10-settings.yaml` | Payday 25th to 1st, back up through the system Save dialog, Delete all data (Cancel, Back up first, Delete everything), relaunch, restore (wrong then right passphrase), 30-day reminder, delete the statement | `capitec-3-month.fake.pdf` in Downloads; developer tools (backdates the last backup) |
| `che-14-stale-hint.yaml` | Import the 3-month fake (ends 30 Nov), Home shows "Your statement ends 30 Nov.", its Import statement opens Import, a synthetic statement ending today removes the hint | `capitec-3-month.fake.pdf` in Downloads (device date after 1 Dec 2026); developer tools "Load sample statement ending today" |
| `che-21-import-fnb.yaml` | Import lists FNB, import the 1-month FNB fake, Home and Settings show it, the same file again is refused | `fnb-1-month.fake.pdf` in Downloads |
| `che-22-two-banks.yaml` | Import Capitec then FNB: fees by bank, the transfer between them marked, account filter, duplicate debit order, delete one bank's statement | `capitec-3-month.fake.pdf` and `fnb-own-transfer.fake.pdf` in Downloads |

Every flow starts with `launchApp: clearState: true` and onboards itself, so the flows run in any order and
alone. Only synthetic `*.fake.pdf` fixtures go on the emulator: never push a real statement.

## Run them

Needs Maestro 2.x, JDK 21 and an emulator (the examples use `emulator-5554`; always name the device when
more than one is attached).

```sh
export JAVA_HOME=/opt/homebrew/opt/openjdk@21/libexec/openjdk.jdk/Contents/Home   # or $(/usr/libexec/java_home -v 21)

# 1. A debug build with the developer tools (che-4, che-7, che-8 and che-14 load fake data from Settings).
VITE_CHECKZY_DEV_TOOLS=true pnpm android:build
adb -s emulator-5554 install -r apps/mobile/android/app/build/outputs/apk/debug/app-debug.apk

# 2. The synthetic statements: Capitec for che-6, che-9, che-10 and che-14, FNB for che-21 and che-22 (once per emulator; clearState does not remove it).
adb -s emulator-5554 push packages/statement-parsers/fixtures/capitec-3-month.fake.pdf /sdcard/Download/
adb -s emulator-5554 push packages/statement-parsers/fixtures/fnb-1-month.fake.pdf /sdcard/Download/
adb -s emulator-5554 push packages/statement-parsers/fixtures/fnb-own-transfer.fake.pdf /sdcard/Download/

# 3. Every flow, or one of them.
maestro --device emulator-5554 test apps/mobile/.maestro/
maestro --device emulator-5554 test apps/mobile/.maestro/che-6-import-statement.yaml
```

Failures leave a screenshot and the screen hierarchy under `~/.maestro/tests/<timestamp>/`.

## Writing flows

- Assert on what the screen settles on (the Home dashboard, a list row), and use `extendedWaitUntil` for
  anything that loads, rather than tapping straight after a navigation.
- Use gesture navigation on the emulator: with 3-button navigation, `tapOn: "Home"` presses Android's own Home button.
- Dev-tools buttons sit near the bottom navigation: scroll to them with `centerElement: true` so the tap
  does not land on a tab.
- Android's file dialogs (DocumentsUI: "Browse files", Restore, and the backup's Save dialog) are native views, so
  Maestro taps them by text (`SAVE`, a file name). Backups che-10 saves stay in Downloads, because `clearState` does not touch
  shared storage, so flows scroll to their file before tapping it. Its restore picks the newest backup, which Downloads lists first. To tidy up:
  `adb -s emulator-5554 shell 'rm -f /sdcard/Download/checkzy-backup-*'`.
- A sheet's first field takes focus, so the keyboard is up: `hideKeyboard` before `back` to close the sheet.
- Regexes match the whole text node. A row such as Settings > Payday is one node ("Payday" + value), so
  match it as `"Payday.*25th of the month"`.

## Last results (CHE-22)

Maestro 2.14.0, `emulator-5554` (Pixel 5 emulator, Android 17, API 37), dev-tools debug build of
`feat/che-22-all-banks-in-one-view`, 18 Dec 2026, light mode and gesture navigation, with the three fixtures and one
che-10 backup in Downloads:

```text
[Passed] che-10-settings (2m 43s)
[Passed] che-14-stale-hint (48s)
[Passed] che-21-import-fnb (38s)
[Passed] che-22-two-banks (1m 5s)
[Passed] che-4-category-survives-restart (41s)
[Passed] che-5-onboarding (23s)
[Passed] che-6-import-statement (34s)
[Passed] che-7-home (43s)
[Passed] che-8-transactions (1m 55s)
[Passed] che-9-subscriptions (45s)
10/10 Flows Passed in 10m 16s
```

## Last results (CHE-21)

Maestro 2.14.0, `emulator-5554` (Pixel 5 emulator, Android 17, API 37), dev-tools debug build of
`feat/che-21-import-fnb-statement`, 18 Dec 2026, light mode and gesture navigation, starting with only
`capitec-3-month.fake.pdf` and `fnb-1-month.fake.pdf` in Downloads:

```text
[Passed] che-10-settings (2m 36s)
[Passed] che-14-stale-hint (44s)
[Passed] che-21-import-fnb (34s)
[Passed] che-4-category-survives-restart (39s)
[Passed] che-5-onboarding (18s)
[Passed] che-6-import-statement (27s)
[Passed] che-7-home (41s)
[Passed] che-8-transactions (1m 51s)
[Passed] che-9-subscriptions (41s)
9/9 Flows Passed in 8m 32s
```

On a new emulator the file picker opens on an empty "Recent": open Downloads in it once, it is remembered.

## Last results (CHE-14)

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

## Last results (CHE-15)

Maestro 2.14.0, `emulator-5554` (Android emulator, not a real phone), dev-tools debug build of
`feat/che-15-status-bar-dark-mode`, 17 Dec 2026, light mode and gesture navigation, starting with only
`capitec-3-month.fake.pdf` in Downloads:

```text
[Passed] che-10-settings (2m 18s)
[Passed] che-7-home (31s)
[Passed] che-5-onboarding (15s)
[Passed] che-9-subscriptions (34s)
[Passed] che-4-category-survives-restart (32s)
[Passed] che-6-import-statement (22s)
[Passed] che-8-transactions (1m 34s)
7/7 Flows Passed in 6m 7s
```

## Last results (CHE-10)

Maestro 2.14.0, `emulator-5554` (Android emulator, not a real phone), dev-tools debug build of
`feat/che-10-settings-backup-delete`, 17 Dec 2026, starting with only `capitec-3-month.fake.pdf` in Downloads:

```text
[Passed] che-10-settings (2m 29s)
[Passed] che-7-home (32s)
[Passed] che-5-onboarding (15s)
[Passed] che-9-subscriptions (36s)
[Passed] che-4-category-survives-restart (33s)
[Passed] che-6-import-statement (21s)
[Passed] che-8-transactions (1m 36s)
7/7 Flows Passed in 6m 23s
```

## Last results (CHE-16)

Maestro 2.14.0, `emulator-5554` (Android emulator, not a real phone), dev-tools debug build of
`feat/che-16-maestro-flows-pass`, 16 Dec 2026. Two full runs back to back:

```text
== run 1: maestro --device emulator-5554 test apps/mobile/.maestro/
[Passed] che-7-home (28s)
[Passed] che-5-onboarding (13s)
[Passed] che-9-subscriptions (36s)
[Passed] che-4-category-survives-restart (29s)
[Passed] che-6-import-statement (22s)
[Passed] che-8-transactions (1m 32s)
6/6 Flows Passed in 3m 39s

== run 2: maestro --device emulator-5554 test apps/mobile/.maestro/
[Passed] che-7-home (34s)
[Passed] che-5-onboarding (14s)
[Passed] che-9-subscriptions (35s)
[Passed] che-4-category-survives-restart (32s)
[Passed] che-6-import-statement (23s)
[Passed] che-8-transactions (1m 31s)
6/6 Flows Passed in 3m 50s
```
