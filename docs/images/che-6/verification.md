# CHE-6 verification: import a Capitec statement

- **Where:** Android emulator `emulator-5554` (API 37, 1080x2400). Not yet checked on a real phone.
- **When:** 2026-12-16, branch `feat/che-6-import-capitec-statement`. Debug APK, JDK 21.
- **Data:** SYNTHETIC statements only (`packages/statement-parsers/fixtures/*.fake.pdf`, plus a few throwaway synthetic
  files from the same generator with other invented accounts, for the cancel, offline and dark-mode runs). The real
  statement was used only by the local Node test below and never went to the emulator. All PDFs were deleted from
  `/sdcard/Download` afterwards.

Screenshots are 640 px high (`sips -Z 640`).

## Commands

```
pnpm turbo run lint typecheck test build --force    # 20/20 tasks successful
#   core 118, ui 78, db 55, statement-parsers 42, categorisation 51, mobile 148 tests; check:arch: no violations
pnpm --filter mobile exec vitest run src/app/real-statement.local.test.ts   # local only (8 passed; skipped when the file is absent)

export JAVA_HOME=/opt/homebrew/opt/openjdk@21/libexec/openjdk.jdk/Contents/Home
export ANDROID_HOME=/opt/homebrew/share/android-commandlinetools
pnpm android:build                                   # BUILD SUCCESSFUL
(cd apps/mobile/android && ./gradlew testDebugUnitTest)   # SharedPdfPolicyTest: 6 tests, 0 failures

adb -s emulator-5554 uninstall za.co.checkzy.app
adb -s emulator-5554 install apps/mobile/android/app/build/outputs/apk/debug/app-debug.apk
adb -s emulator-5554 push packages/statement-parsers/fixtures/<name>.fake.pdf /sdcard/Download/
adb -s emulator-5554 shell content call --method scan_volume --uri content://media --arg external_primary

# Share intent: Files app -> long-press the PDF -> Share -> Checkzy (cold start: app force-stopped first; warm: app running)
adb -s emulator-5554 shell am force-stop za.co.checkzy.app
# `am start -a android.intent.action.SEND -t application/pdf --eu android.intent.extra.STREAM content://...` reaches
# MainActivity, but the shell cannot grant read access to MediaStore or DocumentsUI URIs, so the plugin correctly
# turns it away. The Files app share sheet grants access, as the Capitec app would.

# Offline
adb -s emulator-5554 shell cmd connectivity airplane-mode enable; svc wifi disable; svc data disable

# Cancel: the import is under a second on this emulator, so the WebView and its worker were slowed with DevTools
# (Emulation.setCPUThrottlingRate) to catch 06 Importing and press Cancel.

# Dark mode
adb -s emulator-5554 shell cmd uimode night yes

# Screenshots
adb -s emulator-5554 exec-out screencap -p > raw.png && sips -Z 640 raw.png --out NN-name.png
```

## Real statement (local Node test, booleans only)

| Check | Result |
|---|---|
| Recognised as Capitec | true |
| Transaction count equals the dated rows in the statement's Transaction History | true |
| Money in equals the statement's Money In total | true |
| Money out equals the statement's Money Out total (less its fees) | true |
| Fees equal the sum of the fee lines and the statement's Total Fees | true |
| Closing balance reconciles from the opening balance, row by row | true |
| At least 90% categorised | true |
| Imports end to end; the same file again is a duplicate and adds no rows | true |

Capitec prints no transaction count, so the count check compares the parsed rows with an independent count of dated
lines in the Transaction History tables; the row-by-row running balance confirms none is missing.

## Acceptance criteria

| # | Criterion | Evidence |
|---|---|---|
| 1 | Picker import of a 3-month statement shows the steps, then "Sharp, all imported." with count and range | 01, 16, 03; `Import.test.tsx` |
| 2 | Share from another app opens Checkzy and imports (cold and warm start) | 06, 07 (cold), 08 (warm) |
| 3 | Numbers match the statement: count, money in, money out, fees | Real-statement table above; parser tests on fixtures |
| 4 | At least 90% auto-categorised; the rest under "Needs a category" | 03 (97%), 04; real statement: true |
| 5 | Password prompt; the right password continues; it is not saved | 10, 12. The app's data folder and its log lines do not contain the test password |
| 6 | Wrong password says so and can be retried | 11 |
| 7 | Another bank or a scanned image: "We can't read this file yet", choose another | 13, 14 |
| 8 | Same statement twice: "You've already imported this one", no duplicates | 09 (same file), 08 (1 month inside 3 months); Home count unchanged |
| 9 | Cancel mid-import saves nothing and returns to Import | 16 then 17; Home count unchanged (8 142 before and after) |
| 10 | Works offline | 18 (airplane mode on); `Import.test.tsx` asserts no `fetch` |

Also checked: totals that don't add up save nothing (15); Android back goes problem → Import → Home; logcat has no
crash from the app and no statement text (Capacitor logging is `none`; the share plugin logs only exception types).

## Screenshots

| # | File | Shows |
|---|---|---|
| 1 | [01-picker-synthetic-pdfs.png](./01-picker-synthetic-pdfs.png) | System picker (Choose PDF) listing only the synthetic fixtures |
| 2 | [02-import-screen-light.png](./02-import-screen-light.png) | 05 Import statement: Browse files, supported banks, already imported |
| 3 | [03-result-3-month.png](./03-result-3-month.png) | 07 "Sharp, all imported." 111 transactions · 1 Sep → 30 Nov 2026, 97% categorised |
| 4 | [04-needs-a-category.png](./04-needs-a-category.png) | The 3 uncategorised rows under "Needs a category" |
| 5 | [05-home-after-import.png](./05-home-after-import.png) | Home after the import (interim card until CHE-7) |
| 6 | [06-share-sheet-checkzy.png](./06-share-sheet-checkzy.png) | Android share sheet from Files, with Checkzy |
| 7 | [07-share-cold-start-result.png](./07-share-cold-start-result.png) | Shared into a stopped app (cold start): imported |
| 8 | [08-overlap-already-imported.png](./08-overlap-already-imported.png) | Warm share of the 1-month statement inside the 3-month one: already imported |
| 9 | [09-same-file-already-imported.png](./09-same-file-already-imported.png) | The same 3-month file again: already imported, with its period and date |
| 10 | [10-password-prompt.png](./10-password-prompt.png) | 08 password prompt, "Unlock and import" |
| 11 | [11-wrong-password-retry.png](./11-wrong-password-retry.png) | Wrong password: "That password didn't work", field cleared for a retry |
| 12 | [12-password-unlocked-result.png](./12-password-unlocked-result.png) | Right password: imported |
| 13 | [13-other-bank-cant-read.png](./13-other-bank-cant-read.png) | Another bank's statement: "We can't read this file yet" |
| 14 | [14-scanned-cant-read.png](./14-scanned-cant-read.png) | Scanned image PDF: "We can't read this file yet" |
| 15 | [15-totals-mismatch.png](./15-totals-mismatch.png) | Totals that don't add up: nothing saved |
| 16 | [16-importing-steps.png](./16-importing-steps.png) | 06 Importing: progress bar and the four steps, Cancel |
| 17 | [17-cancelled-back-on-import.png](./17-cancelled-back-on-import.png) | After Cancel: back on Import, nothing added (taken before the header was moved inline) |
| 18 | [18-offline-airplane-import-result.png](./18-offline-airplane-import-result.png) | Imported with airplane mode on |
| 19 | [19-dark-import-screen.png](./19-dark-import-screen.png) | Dark: 05 Import statement |
| 20 | [20-dark-result.png](./20-dark-result.png) | Dark: 07 result |
| 21 | [21-dark-password.png](./21-dark-password.png) | Dark: 08 password prompt |
| 22 | [22-dark-cant-read.png](./22-dark-cant-read.png) | Dark: "We can't read this file yet" |

## Found and fixed on the emulator

- pdfjs's own worker module greets the main thread from inside our worker; the adapter now ignores anything that is
  not its own reply (unit-tested).
- After the app was killed, Android relaunched the task with the original SEND intent but without its extras and with
  an expired read grant, which showed "We couldn't read this PDF". The plugin now falls back to ClipData/data for the
  URI and ignores a replayed launch share it can no longer read.

## Not run

- The Maestro flow `apps/mobile/.maestro/che-6-import-statement.yaml` was written but not run (Maestro is not installed).

## Afterwards

Synthetic PDFs deleted from `/sdcard/Download`, app data cleared (`pm clear`), night mode off, airplane mode off,
Wi-Fi and mobile data on.
