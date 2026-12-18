import { accountIdOf, type AccountId } from "../domain/account";
import type { CancelSignal } from "../domain/cancel-signal";
import { money, type Money } from "../domain/money";
import type { Statement } from "../domain/statement";
import {
  StatementImportError,
  type ImportProgress,
  type ImportSummary,
  type ParsedStatement,
  type StatementPage,
  type StatementRow,
} from "../domain/statement-import";
import type { Transaction } from "../domain/transaction";
import type { Categoriser } from "../ports/categoriser";
import type { Clock } from "../ports/clock";
import type { Hasher } from "../ports/hasher";
import type { PdfTextExtractor } from "../ports/pdf-text-extractor";
import type { RecurringSummary } from "../ports/recurring-summary-source";
import type { ImportRequest, StatementImporter } from "../ports/statement-importer";
import type { StatementParser } from "../ports/statement-parser";
import type { StatementRepository } from "../ports/statement-repository";
import type { TransactionRepository } from "../ports/transaction-repository";

/** Real statements are a few hundred KB; anything this big is not one, so it is never read. */
export const MAX_STATEMENT_BYTES = 20 * 1024 * 1024;

/** Every PDF starts with these bytes ("%PDF-"). */
const PDF_SIGNATURE = [0x25, 0x50, 0x44, 0x46, 0x2d] as const;

/** Progress updates while categorising: about this many, however long the statement is. */
const CATEGORISING_UPDATES = 40;

const ID_HEX_LENGTH = 32;

export interface ImportStatementDeps {
  readonly extractor: PdfTextExtractor;
  /** Tried in order; the first whose `canParse` is true reads the statement. */
  readonly parsers: readonly StatementParser[];
  /** The categoriser chain with the user's current merchant rules; loaded once per import. */
  readonly loadCategoriser: () => Promise<Categoriser>;
  readonly hasher: Hasher;
  readonly statements: StatementRepository;
  readonly transactions: Pick<TransactionRepository, "findExistingIds">;
  readonly clock: Clock;
  /** DetectRecurring over the history plus these rows (the "Checking for subscriptions" step); none found without it. */
  readonly findRecurring?: (incoming: readonly Transaction[], accountId: AccountId) => Promise<RecurringSummary | null>;
}

/** Read, parse, check totals, skip duplicates, categorise, then save once: Cancel before "saving" or any failure saves nothing; from "saving" on, Cancel is ignored. */
export function createStatementImporter(deps: ImportStatementDeps): StatementImporter {
  return { importStatement: (request) => importStatement(deps, request) };
}

async function importStatement(deps: ImportStatementDeps, request: ImportRequest): Promise<ImportSummary> {
  const { bytes, signal } = request;
  const report = request.onProgress ?? (() => undefined);
  throwIfCancelled(signal);
  checkIsPdf(bytes);
  report({ step: "reading", pagesRead: 0, pageCount: null });

  const fileSha256 = await deps.hasher.sha256Hex(bytes);
  const sameFile = await deps.statements.findByFileSha256(fileSha256);
  if (sameFile !== null) throw duplicate(sameFile);
  throwIfCancelled(signal);

  // pdfjs takes ownership of (detaches) what it reads; a copy keeps `bytes` usable for a password retry.
  const pages = await deps.extractor.extract(bytes.slice(), {
    ...(request.password === undefined ? {} : { password: request.password }),
    ...(signal === undefined ? {} : { signal }),
    onPage: (pagesRead, pageCount) => {
      report({ step: "reading", pagesRead, pageCount });
    },
  });
  throwIfCancelled(signal);

  const parsed = parseStatement(deps.parsers, pages);
  report({ step: "finding", pageCount: pages.length, bankName: parsed.bankName });
  checkStatementTotals(parsed);

  const accountRef = await deps.hasher.sha256Hex(`${parsed.bankId}:${parsed.accountNumber}`);
  const samePeriod = await deps.statements.findByAccountAndPeriod({
    bankId: parsed.bankId,
    accountRef,
    periodStart: parsed.periodStart,
    periodEnd: parsed.periodEnd,
  });
  if (samePeriod !== null) throw duplicate(samePeriod);

  const ids = await transactionIds(deps.hasher, accountRef, parsed.rows);
  const existing = await deps.transactions.findExistingIds(ids);
  const newTransactionCount = ids.filter((id) => !existing.has(id)).length;
  if (newTransactionCount === 0) throw duplicate(null);
  throwIfCancelled(signal);

  const statement: Statement = {
    id: `st_${fileSha256.slice(0, ID_HEX_LENGTH)}`,
    bankId: parsed.bankId,
    periodStart: parsed.periodStart,
    periodEnd: parsed.periodEnd,
    importedAt: deps.clock.now().toISOString(),
    accountRef,
    fileSha256,
    transactionCount: parsed.rows.length,
  };
  const categoriser = await deps.loadCategoriser();
  const transactions = await categoriseRows(categoriser, parsed.rows, ids, statement.id, report, signal);

  report({ step: "subscriptions", found: null });
  const recurring = deps.findRecurring === undefined ? null : await deps.findRecurring(transactions, accountIdOf({ bankId: parsed.bankId, accountRef }));
  report({ step: "subscriptions", found: recurring?.count ?? 0 });
  throwIfCancelled(signal);
  report({ step: "saving" });

  await deps.statements.saveImport(statement, transactions);
  return {
    statement,
    bankName: parsed.bankName,
    transactionCount: transactions.length,
    newTransactionCount,
    moneyIn: parsed.totals.moneyIn,
    moneyOut: parsed.totals.moneyOut,
    fees: parsed.totals.fees,
    categorisedCount: transactions.filter((transaction) => transaction.categoryId !== null).length,
    recurring,
  };
}

function checkIsPdf(bytes: Uint8Array): void {
  if (bytes.byteLength > MAX_STATEMENT_BYTES) {
    throw new StatementImportError("too-large", "The file is larger than any statement Checkzy reads.");
  }
  if (!PDF_SIGNATURE.every((byte, index) => bytes[index] === byte)) {
    throw new StatementImportError("unsupported", "The file is not a PDF.");
  }
}

/** A scanned statement is pictures of text: there is nothing to read. */
function hasTextLayer(pages: readonly StatementPage[]): boolean {
  return pages.some((page) => page.items.some((item) => item.text.trim() !== ""));
}

function parseStatement(parsers: readonly StatementParser[], pages: readonly StatementPage[]): ParsedStatement {
  if (!hasTextLayer(pages)) {
    throw new StatementImportError("unsupported", "The PDF has no text layer (a scanned image).");
  }
  const parser = parsers.find((candidate) => candidate.canParse(pages));
  if (parser === undefined) {
    throw new StatementImportError("unsupported", "No parser recognises this statement's layout.");
  }
  return parser.parse(pages);
}

function sum(rows: readonly StatementRow[], include: (row: StatementRow) => boolean): Money {
  return money(rows.filter(include).reduce((total, row) => total + row.amount.cents, 0));
}

/** Rows must match the statement's money in, money out, fees and every running balance, or nothing is saved. */
export function checkStatementTotals(parsed: ParsedStatement): void {
  const { rows, totals } = parsed;
  const matches =
    sum(rows, (row) => !row.isFee && row.amount.cents > 0).cents === totals.moneyIn.cents &&
    sum(rows, (row) => !row.isFee && row.amount.cents < 0).cents === totals.moneyOut.cents &&
    sum(rows, (row) => row.isFee).cents === totals.fees.cents &&
    runningBalancesReconcile(parsed);
  if (!matches) {
    throw new StatementImportError("totals-mismatch", "The rows read do not add up to the statement's totals.");
  }
}

function runningBalancesReconcile({ rows, totals }: ParsedStatement): boolean {
  let balance = totals.openingBalance.cents;
  for (const row of rows) {
    balance += row.amount.cents;
    if (row.balance !== null && row.balance.cents !== balance) return false;
  }
  return balance === totals.closingBalance.cents;
}

/** Same bank row, same id in every statement (account, date, text, amount, balance, occurrence), so overlaps never duplicate. */
export async function transactionIds(
  hasher: Hasher,
  accountRef: string,
  rows: readonly StatementRow[],
): Promise<string[]> {
  const occurrences = new Map<string, number>();
  return Promise.all(
    rows.map((row) => {
      const key = [row.date, row.description, row.amount.cents, row.balance?.cents ?? ""].join("|");
      const occurrence = occurrences.get(key) ?? 0;
      occurrences.set(key, occurrence + 1);
      return hasher
        .sha256Hex(`${accountRef}|${key}|${occurrence}`)
        .then((hex) => `tx_${hex.slice(0, ID_HEX_LENGTH)}`);
    }),
  );
}

async function categoriseRows(
  categoriser: Categoriser,
  rows: readonly StatementRow[],
  ids: readonly string[],
  statementId: string,
  report: (progress: ImportProgress) => void,
  signal: CancelSignal | undefined,
): Promise<Transaction[]> {
  const every = Math.max(1, Math.floor(rows.length / CATEGORISING_UPDATES));
  const transactions: Transaction[] = [];
  report({ step: "categorising", done: 0, total: rows.length, found: rows.length });
  for (const [index, row] of rows.entries()) {
    throwIfCancelled(signal);
    const id = ids[index];
    if (id === undefined) throw new Error("Every row needs an id");
    const categorisation = await categoriser.categorise(row);
    transactions.push({
      id,
      date: row.date,
      description: row.description,
      amount: row.amount,
      balance: row.balance,
      categoryId: categorisation?.categoryId ?? null,
      categorySource: categorisation?.source ?? null,
      statementId,
    });
    const done = index + 1;
    if (done % every === 0 || done === rows.length) {
      report({ step: "categorising", done, total: rows.length, found: rows.length });
    }
  }
  return transactions;
}

function duplicate(existing: Statement | null): StatementImportError {
  return new StatementImportError("duplicate", "This statement is already imported.", existing);
}

function throwIfCancelled(signal: CancelSignal | undefined): void {
  if (signal?.aborted === true) throw new StatementImportError("cancelled", "The import was cancelled.");
}
