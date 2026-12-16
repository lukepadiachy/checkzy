# CHE-8 Transactions, search and categories: verification

Emulator `emulator-5554` (AVD `checkzy`, 1080 x 2400), debug build with developer tools
(`VITE_CHECKZY_DEV_TOOLS=true pnpm android:build`), device date Wednesday 16 December 2026.
Data: **synthetic only**. Settings > Developer tools > "Load Transactions sample"
(`apps/mobile/src/app/dev/transactions-sample.ts`: 17 rows, including seven "POS PURCHASE KWIKSPAR SAMPLE 0000*0000"
purchases and three rows that need a category) and "Load 5,000 rows" (`longListTransactions`, the newest 5 000 rows
of the synthetic history). For the "future imports" check, the two synthetic fixtures
`capitec-1-month-overlap.fake.pdf` and `capitec-3-month.fake.pdf` were pushed to `/sdcard/Download`, imported
with the system picker, and deleted afterwards. No real statement was opened, read or pushed. Screenshots were
resized with `sips -Z 640` (the two frame sheets to 1280). I looked at each one, and they show only synthetic rows.

The APK was first installed over the CHE-7 install (`adb install -r`, existing database). Migration 0003 and the
merchant-key backfill ran on that data, and searching "checkers" found the existing rows (not kept as a screenshot).

| # | Acceptance criterion | Evidence |
|---|---|---|
| 1 | Grouped by day, newest first, and each day shows its total | [01-list-grouped-light.png](01-list-grouped-light.png) (Wed 16 Dec −R538.10 = −R7.50 − R188.00 − R342.60). Tests: `day-groups.test.ts`, `transaction-filters.test.ts` "day totals" (a whole day's total even when a page ends part-way through it), `Transactions.test.tsx` "groups rows by day" |
| 2 | Search "kwik" shows only Kwikspar (case-insensitive, matches the cleaned name and the raw line) | [02-search-merchant-kwik.png](02-search-merchant-kwik.png). Tests: `transaction-filter.test.ts` (`matchesSearch`), `transaction-filters.test.ts` (SQL, including the abbreviated-line case "pick n" → "PNP …", `%`/`_` escaped, and a check that SQL agrees with core), `Transactions.test.tsx` |
| 3 | Search "342.60" finds −R342.60; "342,60", "R342.60", "-342.60" too | [03-search-amount-342-60.png](03-search-amount-342-60.png) ("342,60"). The rules are in `packages/core/src/domain/transaction-filter.ts`, tested in `transaction-filter.test.ts` (each form, thousands separators, the whole-rand range, signs, what counts as text) and in `Transactions.test.tsx` (each of the four forms on the screen) |
| 4 | "Needs a category (N)" chip; categorising one updates the count live; the CHE-6 deep link still works | Before: [04-needs-category-before.png](04-needs-category-before.png) (3). Picker: [05](05-detail-needs-category.png), [06](06-picker-takeaways.png). Count drops to (2) while the sheet is still open: [07](07-detail-categorised-by-you.png), [08-needs-category-after.png](08-needs-category-after.png). Import result card → list with the chip on: [18](18-second-import-result.png) → [19-import-result-deep-link-chip.png](19-import-result-deep-link-chip.png). Tests: `Transactions.test.tsx` (count, live update, `/transactions/needs-category` redirect), `Import.test.tsx`, `transactions-search.test.ts` |
| 5 | Detail: cleaned merchant, date (time omitted: statements carry no time), amount, exact statement line, "Categorised by rule / on-device AI / you" | [10-detail-kwikspar-rule.png](10-detail-kwikspar-rule.png) ("Categorised by rule"), [07](07-detail-categorised-by-you.png) ("by you"). "On-device AI" is in the code and waits for CHE-11 (no `ai` rows exist yet). Tests: `Transactions.test.tsx` "12 Transaction detail", migration backfill in `migrate.test.ts`, source round trip in `merchant-rules.test.ts` |
| 6 | Change one category with the picker; the detail and Home's totals update | [09-home-before-change.png](09-home-before-change.png) (Groceries R2 366) → [11-picker-kwikspar.png](11-picker-kwikspar.png) → [14-home-after-change.png](14-home-after-change.png) (Takeaways R1 433, Groceries R1 120). Test: `Transactions.test.tsx` "refreshes Home's totals" (staleTime ∞, so only the invalidation can refresh Home) |
| 7 | "Apply to all Kwikspar transactions" updates all 7 (source `user`) and saves a rule that future imports use first; a re-import never overwrites a user category | On: [12-apply-to-all-on.png](12-apply-to-all-on.png) → all seven Takeaways: [13-apply-to-all-result.png](13-apply-to-all-result.png), [13b-list-after-apply-to-all.png](13b-list-after-apply-to-all.png). Future import: a rule on "Sample Grocer" after the 1-month import ([16](16-sample-grocer-before-rule.png), [17](17-sample-grocer-rule-on.png)), then the 3-month import: its new November rows arrive as Shopping, "Categorised by you" ([20](20-next-import-uses-rule.png), [21](21-next-import-row-categorised-by-you.png)). Tests: `categorise-transaction.test.ts`, `user-rules.test.ts` (user rule beats the dictionary and the bank label; fee parts stay bank fees), `merchant-rules.test.ts` (coalesce keeps the user's category and source), `merchant-rules-import.test.ts` (real fixture PDFs through the full importer, both directions) |
| 8 | Recurring badge, behind a port whose adapter returns nothing until CHE-9 | Not visible on the emulator, as expected (`noRecurringTransactionsYet`). Tests: `RecurringBadge.test.tsx`, `Transactions.test.tsx` "Recurring badge" (a fake lookup marks one row; the placeholder marks none) |
| 9 | 5 000 rows scroll without blank gaps (virtualised, paged from the repository) | [25-long-list-top.png](25-long-list-top.png), screenshots during a fling: [26](26-long-list-mid-fling-1.png), [27](27-long-list-mid-fling-2.png); the oldest of the 5 000 rows reached: [28](28-long-list-after-flings.png). Screen recordings: see the next section. Test: `Transactions.test.tsx` "loads older pages" (pages in as the window scrolls; rows that scroll away leave the DOM) |
| - | Dark mode | [22-list-dark.png](22-list-dark.png), [23-detail-dark.png](23-detail-dark.png), [24-picker-dark.png](24-picker-dark.png) |

## Long-list scrolling (criterion 9)

These numbers come from an emulator, not a phone. They were measured with `dumpsys gfxinfo` and
`adb screenrecord`, and the frames were sampled with ffmpeg.

| Run | Input | Frames | Janky | p90 / p99 | Blank list frames |
|---|---|---|---|---|---|
| Hard human flings | 25 × `input swipe` 1 400 px in 250 ms, 0.4 s apart | 1 136 | 0.79% | 21 / 31 ms | none in 98 sampled frames ([29](29-scroll-5000-human-fling-frames.png)) |
| Extreme, continuous | 40 × 1 500 px in 100 ms, back to back (~15 000 px/s) | 439 | 1.37% | 20 / 24 ms | a few short ones (about 7 of 73 sampled frames, [30](30-scroll-5000-extreme-input-frames.png)) |

The first build drew 12 rows past each edge of the screen (about 850 px). At extreme input it showed about 1 s of blank frames.
The Recurring lookup was also keyed on the visible rows, which started a new query on every scroll frame.
The fix draws 40 rows past each edge (about 2 800 px) and keys the Recurring lookup on the loaded rows, so it changes once per page.
After the fix, hard flings at human speed show no gaps. At the extreme rate the WebView still sometimes scrolls
further ahead than JavaScript has drawn, so those short gaps remain. This should be checked again on a real phone.

## Commands

```
CHECKZY_REAL_STATEMENT=/nonexistent pnpm turbo run lint typecheck test build --env-mode=loose
Tasks: 20 successful, 20 total
core 214 · categorisation 78 · ui 89 · db 87 · statement-parsers 42 · mobile 208 passed (8 skipped: the local real-statement check, kept off)
```

Maestro: `apps/mobile/.maestro/che-8-transactions.yaml` is written but has not been run, because Maestro is not installed. The steps above were driven with
`adb` (`input tap/text/swipe` and `uiautomator dump`) instead.
