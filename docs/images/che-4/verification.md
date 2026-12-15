# CHE-4 verification: secure on-device storage

- **Where:** Android emulator `emulator-5554` (AVD "checkzy", Pixel 8 profile, `sdk_gphone64_arm64`, API 37). Not yet checked on a real phone.
- **When:** 2026-12-15, branch `feat/che-4-encrypted-on-device-storage`.
- **Build:** debug APK with the developer tools on, so fake data can be loaded:
  `VITE_CHECKZY_DEV_TOOLS=true pnpm android:build` with JDK 21
  (`JAVA_HOME=/opt/homebrew/opt/openjdk@21/libexec/openjdk.jdk/Contents/Home`).
- **Data:** all fake (every description says "SAMPLE"). It comes from the developer tools on Settings: "Load sample rows" (9 rows) and "Load 5 years" (24,926 rows).
- **Setup:** the app was uninstalled first, so this run starts with first-run key generation.

| # | Scenario | Result |
|---|---|---|
| 1 | Data survives closing the app | Pass |
| 2 | Data survives an app update (versionCode 1 to 2, `adb install -r`) | Pass |
| 3 | Data is left out of phone backups | Pass |
| 4 | Data can't be read outside the app | Pass |
| 5 | A long history stays fast (24,926 rows) | Pass: slowest query 8.4 ms, Transactions screen 24.6 ms from mount to rows |
| 6 | No internet needed | Pass |

Screenshots are 640 px high (`sips -Z 640`).

---

## 1. Data survives closing the app

1. Load the 9 sample rows.
2. Open Transactions. **SAMPLE FOOD 0000** shows "Needs a category" ([01](./01-transactions-from-database.png)).
3. Change it to **Takeaways** ([02](./02-before-restart-category-changed.png)).
4. Force-stop the app and cold start it:

```
$ adb -s emulator-5554 shell am force-stop za.co.checkzy.app
$ adb -s emulator-5554 shell pidof za.co.checkzy.app
(no pid: process gone, exit=1)
$ adb -s emulator-5554 shell am start -W -n za.co.checkzy.app/.MainActivity
Status: ok
LaunchState: COLD
TotalTime: 537
```

After the restart:

- **Transactions:** the list still shows Takeaways ([03](./03-after-restart-list.png)), and so does the detail screen ([04](./04-after-restart-detail.png)).
- **Categories:** still 16 (seeded by migration `0001_seed_categories`).
- **Settings:** the developer tools still show `dev.sampleData = readable` and its timestamp ([05](./05-after-restart-settings-persisted.png)).

## 2. Data survives an app update

The test build bumped `versionCode` to 2 and `versionName` to 1.1 in `apps/mobile/android/app/build.gradle`. That edit was reverted and not committed. Before the update, the database held 24,926 rows, and one category had been changed to Shopping while offline (scenario 6).

```
$ adb -s emulator-5554 shell dumpsys package za.co.checkzy.app | grep -E "versionCode|versionName|firstInstallTime|lastUpdateTime"   # before
    versionCode=1 minSdk=24 targetSdk=36
    versionName=1.0
    lastUpdateTime=2026-12-15 15:34:20
      firstInstallTime=2026-12-15 15:31:10
$ adb -s emulator-5554 install -r checkzy-v2.apk
Performing Streamed Install
Success
$ adb -s emulator-5554 shell dumpsys package za.co.checkzy.app | grep -E "versionCode|versionName|firstInstallTime|lastUpdateTime"   # after
    versionCode=2 minSdk=24 targetSdk=36
    versionName=1.1
    lastUpdateTime=2026-12-15 15:37:00
      firstInstallTime=2026-12-15 15:31:10
```

After the update:

- **Rows and categories:** 24,926 rows and 16 categories. "POS PURCHASE SAMPLE UNKNOWN 0000" is still Shopping ([10](./10-after-update-v2-list.png), [11](./11-after-update-v2-settings.png)).
- **Same key, same file:** the database opened with the key from the Keystore-backed store. The first 16 bytes of the file (SQLCipher's per-database salt) are the same before and after the update, so the same encrypted file was reopened:

```
before: 00000000: 2680 32a4 773d 1516 31bc 3d38 0aaa 88ce  &.2.w=..1.=8....
after:  00000000: 2680 32a4 773d 1516 31bc 3d38 0aaa 88ce  &.2.w=..1.=8....
```

Schema upgrades are covered by unit tests: `packages/db/src/migrate.test.ts` applies only the new migration and keeps existing rows.

## 3. Data is left out of phone backups

The manifest has `android:allowBackup="false"`, `android:dataExtractionRules="@xml/data_extraction_rules"` (API 31+) and `android:fullBackupContent="@xml/backup_rules"` (API 30 and below). Both XML files exclude every domain, including:

- `database`: the plugin stores the file at `databases/checkzySQLite.db`.
- `sharedpref`: the encrypted key lives in `shared_prefs/sqlite_encrypted_shared_prefs.xml`.

That covers both cloud backup and device-to-device transfer, so nothing needed tightening.

The emulator's Backup Manager is off by default:

```
$ adb -s emulator-5554 shell bmgr enabled
Backup Manager currently disabled
$ adb -s emulator-5554 shell bmgr backupnow za.co.checkzy.app
Running incremental backup for 1 requested packages.
Backup finished with result: Backup is not allowed
Unable to run backup
$ adb -s emulator-5554 shell dumpsys package za.co.checkzy.app | grep -E " flags=\["
    flags=[ DEBUGGABLE HAS_CODE ALLOW_CLEAR_USER_DATA ]          <- no ALLOW_BACKUP
```

For a real attempt, the Backup Manager was turned on with the local transport. A system package was backed up alongside as a control:

```
$ adb -s emulator-5554 shell bmgr enable true
Backup Manager now enabled
$ adb -s emulator-5554 shell bmgr transport com.android.localtransport/.LocalTransport
Selected transport com.android.localtransport/.LocalTransport (formerly com.google.android.gms/.backup.BackupTransportService)
$ adb -s emulator-5554 shell bmgr backupnow za.co.checkzy.app
Running incremental backup for 1 requested packages.
Package za.co.checkzy.app with result: Backup is not allowed
Backup finished with result: Success
$ adb -s emulator-5554 shell bmgr backupnow com.android.providers.settings   # control: a package that allows backup
Package com.android.providers.settings with result: Success
Backup finished with result: Success
$ adb -s emulator-5554 shell bmgr transport com.google.android.gms/.backup.BackupTransportService
$ adb -s emulator-5554 shell bmgr enable false
Backup Manager now disabled
```

## 4. The data can't be read outside the app

```
$ adb -s emulator-5554 shell run-as za.co.checkzy.app ls -la databases
-rw-------  1 u0_a234 u0_a234 61440 2026-12-15 15:31 checkzySQLite.db

$ adb -s emulator-5554 exec-out run-as za.co.checkzy.app cat databases/checkzySQLite.db > checkzy-pulled.db
61440 bytes

$ sqlite3 checkzy-pulled.db "SELECT count(*) FROM transactions;"
Parse error in 2nd command line argument: file is not a database (26)

$ xxd -l 32 checkzy-pulled.db
00000000: 2680 32a4 773d 1516 31bc 3d38 0aaa 88ce  &.2.w=..1.=8....
00000010: ffe1 1c02 274c 3ff4 0e5e 4a1a 41fc 42b4  ....'L?..^J.A.B.

$ head -c 16 checkzy-pulled.db | grep -c "SQLite format 3"
0

$ strings checkzy-pulled.db | grep -i -c -E "sample|groceries|transactions"
0
```

A plain SQLite file starts with `53 51 4c 69 74 65 20 66 6f 72 6d 61 74 20 33 00` ("SQLite format 3"). This one starts with random bytes. The same check after the update, on the 4.9 MB file holding 24,926 rows, also gave `file is not a database (26)`.

**Where the key lives.** It is in `shared_prefs/sqlite_encrypted_shared_prefs.xml`. Both the entry name and the value are encrypted (AES-256-SIV and AES-256-GCM). The Tink keysets that protect them are wrapped by an Android Keystore master key, which can't be exported. The file holds no readable key:

```
$ adb -s emulator-5554 shell run-as za.co.checkzy.app cat shared_prefs/sqlite_encrypted_shared_prefs.xml
<map>
    <string name="__androidx_security_crypto_encrypted_prefs_key_keyset__">12a7017c…</string>
    <string name="AQoY7eOAp9ywAfWh/Fm1vScXH3cxhP5EkNqm">ARRQxSdEXDyg…</string>
    <string name="__androidx_security_crypto_encrypted_prefs_value_keyset__">128801c1…</string>
</map>
```

**The key is not in the logs.** Capacitor logs every plugin call's arguments in debug builds by default. The first emulator run showed this printing the passphrase, so `loggingBehavior` is now `none`. The app was then reinstalled clean, so a new key was generated without being logged. Logcat for the whole verification run afterwards:

```
$ adb -s emulator-5554 logcat -d | grep -c ""
23800
$ adb -s emulator-5554 logcat -d | grep -i -c -E "setEncryptionSecret|passphrase|methodData|Capacitor/Console"
0
$ adb -s emulator-5554 logcat -d | grep -c -E "SAMPLE|x'[0-9a-f]{16}"
0
$ adb -s emulator-5554 logcat -d -b crash | grep -c checkzy
0
```

## 5. A long history stays fast

1. Settings: Developer tools, then "Load 5 years (25,000 rows)": `Loaded 24926 rows (5 years) in 594 ms`.
2. Force-stop, cold start, open Transactions ([06](./06-transactions-25k-rows.png)).
3. Settings: "Time queries" ([07](./07-query-timings-25k-rows.png)).

Each query runs 5 times through the real repository, end to end over the plugin bridge. Results in milliseconds:

| Query (behind which screen) | Run 1: first | Run 1: median | Run 2: first | Run 2: median | Rows |
|---|---|---|---|---|---|
| Transactions: newest 50 | 1.5 | 1.4 | 1.4 | 1.3 | 50 |
| Transactions: 50 from 1 year back | 1.5 | 1.3 | 1.4 | 1.4 | 50 |
| Transactions: 50 from 4 years back | 1.6 | 1.3 | 1.5 | 1.5 | 50 |
| Transaction detail: by id | 1.1 | 0.9 | 0.8 | 0.6 | 1 |
| Home: this month summary | 1.6 | 0.9 | 1.1 | 0.8 | 13 categories |
| Home: last 12 months summary | 8.4 | 2.2 | 7.5 | 2.2 | 16 categories |
| Home: this month's rows | 3.0 | 3.0 | 6.3 | 2.8 | 203 |
| Count all rows | 0.8 | 0.7 | 1.4 | 1.0 | 24,926 |

Timings measured on the screen during a cold start:

| Measure | Run 1 | Run 2 | After the update |
|---|---|---|---|
| Database open (Keystore key, SQLCipher open, migration check) | 13.7 ms | 14.9 ms | 15.4 ms |
| Transactions screen: mount to rows on screen (includes the open) | 24.6 ms | 27.3 ms | 26.9 ms |

Both are far below the 1-second budget. The indexes behind these queries are:

- `transactions_date_id_idx (date, id)`: keyset paging and date ranges.
- `transactions_category_date_idx (category_id, date, id)`: category history.
- `transactions_statement_idx`.

`packages/db/src/repositories/transaction-repository.test.ts` checks with `EXPLAIN QUERY PLAN` that the list and summary queries use these indexes, with no temporary sort.

Logcat is silent in every build (see scenario 4), so the developer tools record these timings and show them on screen.

## 6. No internet needed

```
$ adb -s emulator-5554 shell svc wifi disable
$ adb -s emulator-5554 shell svc data disable
$ adb -s emulator-5554 shell cmd connectivity airplane-mode enable
$ adb -s emulator-5554 shell settings get global airplane_mode_on
1
$ adb -s emulator-5554 shell ping -c 1 -W 2 8.8.8.8
connect: Network is unreachable
```

With the network off:

1. Cold start.
2. Open Transactions.
3. Change "POS PURCHASE SAMPLE UNKNOWN 0000" to **Shopping** ([08](./08-offline-category-saved.png); the status bar shows the airplane icon).
4. Force-stop and cold start again. The list still shows Shopping ([09](./09-offline-after-restart.png)).

Network turned back on afterwards:

```
$ adb -s emulator-5554 shell cmd connectivity airplane-mode disable
$ adb -s emulator-5554 shell svc wifi enable
$ adb -s emulator-5554 shell svc data enable
$ adb -s emulator-5554 shell settings get global airplane_mode_on
0
```

---

## Release builds leave the developer tools out

```
$ pnpm --filter mobile exec vite build                      # no VITE_CHECKZY_DEV_TOOLS
dist/assets/DevToolsPanel.disabled-*.js   0.05 kB           <- empty stand-in only
$ grep -rl -E "Developer tools|SAMPLE" apps/mobile/dist | wc -l
0
$ VITE_CHECKZY_DEV_TOOLS=true pnpm --filter mobile exec vite build
dist/assets/DevToolsPanel-*.js            9.26 kB
```

## Emulator state afterwards

- Night mode: `no`
- Font scale: `1.0`
- Airplane mode: `0`
- Wi-Fi and mobile data: on
- Backup Manager: disabled, transport set back to `com.google.android.gms/.backup.BackupTransportService`

These match the values before testing.
