# CHE-5 verification: onboarding and payday setup

- **Where:** Android emulator `emulator-5554` (Pixel 8 profile, 1080x2400). Not yet checked on a real phone.
- **When:** 2026-12-15, branch `feat/che-5-onboarding-and-payday-setup`.
- **Emulator date:** `adb -s emulator-5554 shell date` gave `Tue Dec 15 19:02:34 SAST 2026`.
- **Build:** normal debug APK (no developer tools), JDK 21.
- **Data:** no real statements. The file picked in step 14 is a 125-byte empty PDF made for the test
  (`sample-statement-fake.pdf`), deleted afterwards.

Screenshots are 640 px high (`sips -Z 640`).

## Commands

```
pnpm turbo run lint typecheck test build        # 14/14 tasks successful
#   core 94 tests, ui 75, db 44, mobile 98; check:arch: no dependency violations

export JAVA_HOME=/opt/homebrew/opt/openjdk@21/libexec/openjdk.jdk/Contents/Home
export ANDROID_HOME=/opt/homebrew/share/android-commandlinetools
pnpm android:build                              # BUILD SUCCESSFUL

# A versionCode 2 build from CHE-4's update test was still installed, so uninstall for a true first launch.
adb -s emulator-5554 uninstall za.co.checkzy.app
adb -s emulator-5554 install apps/mobile/android/app/build/outputs/apk/debug/app-debug.apk
adb -s emulator-5554 shell am start -W -n za.co.checkzy.app/.MainActivity   # LaunchState: COLD

# Android back button
adb -s emulator-5554 shell input keyevent KEYCODE_BACK

# Restart
adb -s emulator-5554 shell am force-stop za.co.checkzy.app
adb -s emulator-5554 shell pidof za.co.checkzy.app                          # (none, exit 1)
adb -s emulator-5554 shell am start -W -n za.co.checkzy.app/.MainActivity   # COLD, TotalTime 714

# File picker
adb -s emulator-5554 shell dumpsys activity activities | grep -m1 topResumedActivity
#   com.google.android.documentsui/com.android.documentsui.picker.PickActivity

# Dark mode, then reset
adb -s emulator-5554 shell cmd uimode night yes
adb -s emulator-5554 shell pm clear za.co.checkzy.app
adb -s emulator-5554 shell cmd uimode night no

# Screenshots
adb -s emulator-5554 exec-out screencap -p > raw.png && sips -Z 640 raw.png --out NN-name.png
```

## Cycle text on the emulator's date (15 Dec 2026)

The ticket's examples use 3 December 2026 (covered by unit tests in `packages/core/src/domain/payday.test.ts`).
On 15 December the expected cycles happen to be the same:

| Payday | Expected for 15 Dec 2026 | Shown |
|---|---|---|
| 25th | 25 Nov → 24 Dec (25 Dec not yet reached) | 25 Nov → 24 Dec |
| 1st | 1 Dec → 31 Dec | 1 Dec → 31 Dec |
| 31st | 30 Nov (November has 30 days) → 30 Dec (day before 31 Dec) | 30 Nov → 30 Dec |
| Last working day | 30 Nov (Mon) → 30 Dec (31 Dec is a Thursday working day) | 30 Nov → 30 Dec |

## Screenshots

| # | File | Shows |
|---|---|---|
| 1 | [01-welcome.png](./01-welcome.png) | First launch after a clean install: 01 Welcome, no bottom nav |
| 2 | [02-privacy.png](./02-privacy.png) | "Get started" → "Your statements never leave your phone." |
| 3 | [03-payday-25th.png](./03-payday-25th.png) | "Sounds good" → "When do you get paid?", 25th selected, "Your cycle: 25 Nov → 24 Dec" |
| 4 | [04-payday-1st.png](./04-payday-1st.png) | Day 1: "On the 1st of each month", 1 Dec → 31 Dec |
| 5 | [05-payday-31st.png](./05-payday-31st.png) | Day 31: "On the 31st of each month", 30 Nov → 30 Dec |
| 6 | [06-payday-last-working-day.png](./06-payday-last-working-day.png) | Last working day of the month: 30 Nov → 30 Dec |
| 7 | [07-back-from-payday-to-privacy.png](./07-back-from-payday-to-privacy.png) | Android back button on Payday → the privacy promise again (app still in front) |
| 8 | [08-first-import.png](./08-first-import.png) | "Continue" → "Add your first Capitec statement" |
| 9 | [09-choose-pdf-system-picker.png](./09-choose-pdf-system-picker.png) | "Choose PDF" → Android's system picker (DocumentsUI), PDFs only |
| 10 | [10-picker-cancelled-back-on-first-import.png](./10-picker-cancelled-back-on-first-import.png) | Back out of the picker (cancel) → still on First import, nothing saved |
| 11 | [11-skip-empty-home.png](./11-skip-empty-home.png) | "Skip for now" → 10 Home empty: cycle, "Nothing to check yet", "Import statement" |
| 12 | [12-relaunch-straight-to-home.png](./12-relaunch-straight-to-home.png) | Force-stop + cold start → Home directly, no onboarding |
| 13 | [13-settings-payday-25th.png](./13-settings-payday-25th.png) | Settings → Your money → Payday "25th of the month" |
| 14 | [14-pdf-picked-lands-on-home.png](./14-pdf-picked-lands-on-home.png) | Fresh launch, picked the test PDF → onboarding done, Home; the file reached the CHE-6 stub. No crash in logcat |
| 15 | [15-dark-welcome.png](./15-dark-welcome.png) | Dark mode Welcome (deep-teal brand surface) |
| 16 | [16-dark-payday.png](./16-dark-payday.png) | Dark mode Payday, 25th selected |

Home's "Import statement" also opens the same system picker (`PickActivity` on top), and backing out returns to Home.

## Not run

- The Maestro flow `apps/mobile/.maestro/che-5-onboarding.yaml` (and the updated CHE-4 flow) were written but not run:
  Maestro is not installed on this machine. The same journey was checked by hand above.

## Afterwards

Night mode off, the test PDF deleted from `/sdcard/Download`, and the app's data cleared (`pm clear`), so the
next launch is a first launch again.
