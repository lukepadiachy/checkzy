import {
  money,
  StatementImportError,
  type IsoDate,
  type Money,
  type ParsedStatement,
  type PositionedText,
  type StatementPage,
  type StatementParser,
  type StatementRow,
  type StatementTotals,
} from "@checkzy/core";
import { rightEdge, toLines, valueAfter, type TextLine } from "../pdf/lines";
import { parseAmount, parsePeriod, parseRowDate, type Period } from "./values";

// FNB bank account layout: page-1 summary, then "Transactions in RAND" tables (Date|Description|Amount|Balance|Bank Charges), then the turnover totals.

export const FNB_BANK_ID = "fnb";

const HEADER = ["date", "description", "amount", "balance"] as const;

const MARKER = /first national bank|\bfnb\.co\.za\b/i;

/** How far (points) an amount may start left of the "Amount" header. */
const AMOUNT_MARGIN = 20;

/** A description starting this far (points) right of the others has lost its first word. */
const MISSING_WORD_GAP = 5;

/** The page-1 "Bank Charges" block. */
const FEE_LABELS = [/^service fees/i, /^cash deposit fees/i, /^cash handling fees/i, /^other fees/i];

interface Columns {
  /** Anything in the description area past this is the reference column, which has no header. */
  readonly referenceX: number;
  readonly amountX: number;
  /** "Accrued Bank Charges": billed later in a fee row of their own, so not read. */
  readonly chargesX: number;
}

interface BankRow {
  readonly date: IsoDate;
  /** Null when the description shares the date's run. */
  readonly descriptionX: number | null;
  readonly description: string;
  readonly reference: string;
  readonly amount: Money;
  readonly balance: Money;
}

function unreadable(reason: string): StatementImportError {
  return new StatementImportError("unreadable", `FNB statement: ${reason}`);
}

function required<T>(value: T | null, what: string): T {
  if (value === null) throw unreadable(`the ${what} is missing`);
  return value;
}

/** Printed lines, with a "Cr"/"Dr" that is its own run joined to the amount before it. */
function statementLines(page: StatementPage): TextLine[] {
  return toLines(page).map(({ y, items }) => {
    const joined: PositionedText[] = [];
    for (const item of items) {
      const previous = joined.at(-1);
      if (previous !== undefined && /^(Cr|Dr)$/.test(item.text)) {
        joined[joined.length - 1] = { ...previous, text: `${previous.text} ${item.text}`, width: rightEdge(item) - previous.x };
      } else {
        joined.push(item);
      }
    }
    return { y, items: joined };
  });
}

function headerColumns({ items }: TextLine): Columns | null {
  const [, description, amount, , charges] = items;
  if (!HEADER.every((label, index) => items[index]?.text.toLowerCase() === label) || !description || !amount) return null;
  return { referenceX: rightEdge(description), amountX: amount.x - AMOUNT_MARGIN, chargesX: charges?.x ?? Infinity };
}

/** A transaction row, or null for any other line; the totals check catches a row missed here. */
function readRow({ items }: TextLine, columns: Columns, period: Period): BankRow | null {
  const [first, ...rest] = items;
  // The date and the description can be one run.
  const match = /^(\d{2} [A-Z][a-z]{2})(?: (.+))?$/.exec(first?.text ?? "");
  if (first === undefined || match === null) return null;
  const [amount, balance] = rest
    .filter((item) => item.x >= columns.amountX && item.x < columns.chargesX)
    .map((item) => parseAmount(item.text));
  if (!amount || !balance) return null;

  const date = parseRowDate(match[1] ?? "", period);
  if (date === null) throw unreadable("a row is dated outside the statement period");
  const words = rest.filter((item) => item.x < columns.amountX);
  const text = (runs: readonly PositionedText[]) => runs.map((run) => run.text).join(" ");
  return {
    date,
    descriptionX: match[2] === undefined ? (words[0]?.x ?? Infinity) : null,
    description: [match[2] ?? "", text(words.filter((item) => item.x < columns.referenceX))].join(" ").trim(),
    reference: text(words.filter((item) => item.x >= columns.referenceX)),
    amount,
    balance,
  };
}

function readRows(pages: readonly (readonly TextLine[])[], period: Period): BankRow[] {
  const rows: BankRow[] = [];
  for (const lines of pages) {
    let columns: Columns | null = null;
    for (const line of lines) {
      columns = headerColumns(line) ?? columns;
      const row = columns === null ? null : readRow(line, columns, period);
      if (row !== null) rows.push(row);
    }
  }
  return rows;
}

/**
 * FNB starts its own charges with "#" ("#Service Fees"). Newer PDFs draw words with a "#" as pictures, so the
 * row's first word, or its whole description, is missing from the text. A wrong guess here cannot be saved: the
 * fee rows must add up to the printed Bank Charges.
 */
function toStatementRow(row: BankRow, leftEdge: number): StatementRow {
  const lostFirstWord = row.description === "" || (row.descriptionX !== null && row.descriptionX > leftEdge + MISSING_WORD_GAP);
  const isFee = row.amount.cents < 0 && (lostFirstWord || row.description.startsWith("#"));
  const placeholder = isFee ? "FNB bank charge" : "FNB credit";
  return {
    date: row.date,
    description: [lostFirstWord && placeholder, row.description, row.reference && `(${row.reference})`].filter(Boolean).join(" "),
    amount: row.amount,
    balance: row.balance,
    bankCategory: null,
    isFee,
  };
}

function readTotals(lines: readonly TextLine[]): StatementTotals {
  const amount = (label: RegExp, what: string) => required(valueAfter(lines, label, parseAmount), what);
  const fees = FEE_LABELS.reduce((total, label) => total + (valueAfter(lines, label, parseAmount)?.cents ?? 0), 0);
  return {
    openingBalance: amount(/^opening balance/i, "opening balance"),
    closingBalance: amount(/^closing balance/i, "closing balance"),
    moneyIn: amount(/^no\. credit transactions(?: \d+)?/i, "credit turnover"),
    // FNB's debit turnover includes the fees, which Checkzy counts on their own.
    moneyOut: money(amount(/^no\. debit transactions(?: \d+)?/i, "debit turnover").cents - fees),
    fees: money(fees),
  };
}

export class FnbPdfParser implements StatementParser {
  readonly bankId = FNB_BANK_ID;

  canParse(pages: readonly StatementPage[]): boolean {
    const isFnb = pages.some((page) => page.items.some((item) => MARKER.test(item.text)));
    return isFnb && pages.some((page) => toLines(page).some((line) => headerColumns(line) !== null));
  }

  parse(pages: readonly StatementPage[]): ParsedStatement {
    const linesByPage = pages.map(statementLines);
    const lines = linesByPage.flat();
    const period = required(valueAfter(lines, /^statement period\s*:?/i, parsePeriod), "statement period");
    // A scheduled payment that failed is listed at 0.00: no money moved.
    const bankRows = readRows(linesByPage, period).filter((row) => row.amount.cents !== 0);
    if (bankRows.length === 0) throw unreadable("no transactions found");
    const leftEdge = Math.min(...bankRows.map((row) => row.descriptionX ?? Infinity));
    return {
      bankId: FNB_BANK_ID,
      bankName: "FNB",
      accountNumber: required(
        valueAfter(lines, /^(?:.*\baccount|transactions in rand.*)\s*:/i, (text) => /^\d{8,16}$/.exec(text)?.[0] ?? null),
        "account number",
      ),
      periodStart: period.start,
      periodEnd: period.end,
      totals: readTotals(lines),
      rows: bankRows.map((row) => toStatementRow(row, leftEdge)),
      statementLineCount: bankRows.length,
    };
  }
}
