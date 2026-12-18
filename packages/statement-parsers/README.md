# @checkzy/statement-parsers

Bank statement parsers (Strategy) and the PDF text extraction they read. Pure TypeScript; imports `@checkzy/core` only.

| Path | What |
|---|---|
| `src/pdf/extract-pages.ts` | Positioned text per page from pdfjs (passed in: the app's Web Worker, or Node in tests). Maps pdfjs errors to stable import codes (`password-required`, `password-incorrect`, `unreadable`, `cancelled`). |
| `src/capitec/capitec-parser.ts` | `CapitecPdfParser`: page-1 summary (period, balances, Money In/Out, Total Fees) and every "Transaction History" table, found by its header. Wrapped lines are joined; a row with a fee becomes the amount plus a fee row. Scheduled and pending lists are ignored. |
| `src/fnb/fnb-parser.ts` | `FnbPdfParser`: FNB bank accounts (not credit cards). Page-1 balances and Bank Charges, every "Transactions in RAND" table, and the turnover totals. "Cr" is money in, unmarked is money out. Rows have no year, so it comes from the statement period. FNB's own charges start with "#"; newer PDFs draw those words as pictures, so a row with no readable name is a fee, and the import is refused unless the fee rows equal the printed Bank Charges. |
| `src/index.ts` | `createStatementParsers()`: the registry. A new bank is a new parser added there. |
| `scripts/generate-fixtures.ts` | Writes the **synthetic** fixtures (`pnpm --filter @checkzy/statement-parsers fixtures`). |
| `fixtures/*.fake.pdf` | Invented people, accounts, merchants and amounts in Capitec's layout: 3-month, 1-month overlap, 24-month, share, password (`Sample-1234`), totals mismatch; in FNB's: 1-month, and the same month with a transfer in from the 3-month Capitec account; plus another bank and a scanned image. |

Real statements are never committed (`.gitignore` allows only `fixtures/**/*.fake.pdf`). The real-statement check is
`apps/mobile/src/app/real-statement.local.test.ts`: it runs only when `~/checkzy-test-statements/capitec-statement-1.pdf`
(or `CHECKZY_REAL_STATEMENT`) exists, and prints booleans only. It reads any supported bank, so point `CHECKZY_REAL_STATEMENT` at an FNB PDF to check that one.
