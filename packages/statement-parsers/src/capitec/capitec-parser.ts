import {
  FEE_PART_PREFIX,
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
import { rightEdge, toLines, type TextLine } from "../pdf/lines";
import { isAmount, isDate, parseAmount, parseDate } from "./values";

// Capitec layout: page-1 summary, then "Transaction History" tables (Date|Description|Category|Money In|Money Out|Fee*|Balance) found by their headers.

export const CAPITEC_BANK_ID = "capitec";

const HEADER = ["date", "description", "category", "money in", "money out", "fee", "balance"] as const;

/** How far (points) a right-aligned amount may sit from its column header's right edge. */
const COLUMN_TOLERANCE = 8;

/** Footer and fine print use a smaller font than table rows (6 pt vs 8 pt). */
const MIN_ROW_HEIGHT_RATIO = 0.85;

const TABLE_END = /includes vat/i;

/** The VAT marker printed after some amounts: its own run, or joined to the amount ("-6.00 *"). */
const VAT_MARKER = /\s*\*$/;

const MARKER = /capitec bank/i;

type NumericColumn = "moneyIn" | "moneyOut" | "fee" | "balance";

interface Columns {
  readonly descriptionX: number;
  readonly categoryX: number;
  readonly numeric: Readonly<Record<NumericColumn, number>>;
  readonly rowHeight: number;
}

interface BankRow {
  readonly date: IsoDate;
  readonly description: string[];
  readonly category: string[];
  readonly amounts: Partial<Record<NumericColumn, Money>>;
}

function unreadable(reason: string): StatementImportError {
  return new StatementImportError("unreadable", `Capitec statement: ${reason}`);
}

function headerColumns(line: TextLine): Columns | null {
  const texts = line.items.map((item) => item.text.toLowerCase().replace(/\*$/, "").trim());
  if (texts.length !== HEADER.length || !HEADER.every((label, index) => texts[index] === label)) return null;
  const [, description, category, moneyIn, moneyOut, fee, balance] = line.items;
  if (!description || !category || !moneyIn || !moneyOut || !fee || !balance) return null;
  return {
    descriptionX: description.x,
    categoryX: category.x,
    numeric: {
      moneyIn: rightEdge(moneyIn),
      moneyOut: rightEdge(moneyOut),
      fee: rightEdge(fee),
      balance: rightEdge(balance),
    },
    rowHeight: Math.max(...line.items.map((item) => item.height)),
  };
}

function numericColumnOf(item: PositionedText, columns: Columns): NumericColumn | null {
  let best: { column: NumericColumn; distance: number } | null = null;
  for (const [column, edge] of Object.entries(columns.numeric) as [NumericColumn, number][]) {
    const distance = Math.abs(rightEdge(item) - edge);
    if (distance <= COLUMN_TOLERANCE && (best === null || distance < best.distance)) best = { column, distance };
  }
  return best?.column ?? null;
}

/** Reads one table line into a new row (it starts with a date) or adds it to `row` (a wrapped line). */
function readTableLine(line: TextLine, columns: Columns, row: BankRow | null): BankRow | "end" {
  const [first] = line.items;
  const date = first !== undefined && isDate(first.text) ? parseDate(first.text) : null;
  if (first !== undefined && isDate(first.text) && date === null) throw unreadable("a row has an impossible date");
  // Something in the date column that is not a date: the table has ended (a new section).
  if (date === null && (first === undefined || first.x < columns.descriptionX - 2)) return "end";
  if (date === null && row === null) throw unreadable("a wrapped line has no row above it");

  const target: BankRow = row !== null && date === null ? row : { date: date ?? "", description: [], category: [], amounts: {} };
  const description: string[] = [];
  const category: string[] = [];
  for (const run of date === null ? line.items : line.items.slice(1)) {
    if (run.text === "*") continue;
    const withoutMarker = run.text.replace(VAT_MARKER, "");
    const item = isAmount(withoutMarker)
      ? { ...run, text: withoutMarker, width: run.width * (withoutMarker.length / run.text.length) }
      : run;
    if (item.x >= columns.categoryX - 2 && isAmount(item.text)) {
      const column = numericColumnOf(item, columns);
      const amount = parseAmount(item.text);
      if (column === null || amount === null) throw unreadable("an amount is outside the columns");
      if (date === null) return "end"; // an amount without a date is not a wrapped line
      if (target.amounts[column] !== undefined) throw unreadable("two amounts in one column");
      target.amounts[column] = amount;
    } else if (item.x < columns.categoryX - 2) {
      description.push(item.text);
    } else {
      category.push(item.text);
    }
  }
  if (description.length > 0) target.description.push(description.join(" "));
  if (category.length > 0) target.category.push(category.join(" "));
  return target;
}

/** Every row of every "Transaction History" table, in statement order. */
function readTransactionTable(pages: readonly StatementPage[]): BankRow[] {
  const rows: BankRow[] = [];
  let last: BankRow | null = null;
  for (const page of pages) {
    let columns: Columns | null = null;
    for (const line of toLines(page)) {
      if (columns === null) {
        columns = headerColumns(line);
        continue;
      }
      const smallPrint = Math.max(...line.items.map((item) => item.height)) < columns.rowHeight * MIN_ROW_HEIGHT_RATIO;
      if (smallPrint || line.items.some((item) => TABLE_END.test(item.text))) {
        columns = null;
        continue;
      }
      const read = readTableLine(line, columns, last);
      if (read === "end") {
        columns = null;
      } else if (read !== last) {
        rows.push(read);
        last = read;
      }
    }
  }
  return rows;
}

/** Summary lines sit before the first table header. */
function summaryLines(pages: readonly StatementPage[]): TextLine[] {
  const lines: TextLine[] = [];
  for (const page of pages) {
    for (const line of toLines(page)) {
      if (headerColumns(line) !== null) return lines;
      lines.push(line);
    }
  }
  return lines;
}

/** The value printed after a label on the same line ("Opening Balance:  R1 234.56"). */
function valueAfter<T>(lines: readonly TextLine[], label: RegExp, parse: (text: string) => T | null): T | null {
  for (const { items } of lines) {
    for (const [index, item] of items.entries()) {
      const match = label.exec(item.text);
      if (match === null) continue;
      const rest = item.text.slice(match[0].length).trim();
      const inline = rest === "" ? null : parse(rest);
      if (inline !== null) return inline;
      const next = items[index + 1];
      const parsed = next === undefined ? null : parse(next.text);
      if (parsed !== null) return parsed;
    }
  }
  return null;
}

function required<T>(value: T | null, what: string): T {
  if (value === null) throw unreadable(`the ${what} is missing`);
  return value;
}

function readAccountNumber(lines: readonly TextLine[]): string {
  for (const { items } of lines) {
    if (!items.some((item) => /^account(?: number| no\.?)?:?$/i.test(item.text))) continue;
    const number = items.find((item) => /^\d{6,16}$/.test(item.text));
    if (number !== undefined) return number.text;
  }
  throw unreadable("the account number is missing");
}

function readTotals(lines: readonly TextLine[]): StatementTotals {
  const amount = (label: RegExp, what: string) => required(valueAfter(lines, label, parseAmount), what);
  const fees = -Math.abs(
    (valueAfter(lines, /^total fees:?/i, parseAmount) ?? amount(/^fee summary:?/i, "fee total")).cents,
  );
  const printedOut = -Math.abs(amount(/^money out\b(?: summary)?:?/i, "money out total").cents);
  return {
    openingBalance: amount(/^opening balance:?/i, "opening balance"),
    closingBalance: amount(/^closing balance:?/i, "closing balance"),
    moneyIn: money(Math.abs(amount(/^money in\b(?: summary)?:?/i, "money in total").cents)),
    // Capitec's printed money-out summary includes the fees, which Checkzy counts on their own.
    moneyOut: money(printedOut - fees),
    fees: money(fees),
  };
}

/** One bank row as Checkzy rows: the amount, then its fee as a separate bank-fee row. */
function toStatementRows(row: BankRow): StatementRow[] {
  const description = row.description.join(" ");
  const bankCategory = row.category.length > 0 ? row.category.join(" ") : null;
  const { moneyIn, moneyOut, fee, balance } = row.amounts;
  if (balance === undefined) throw unreadable("a row has no balance");
  if (moneyIn !== undefined && moneyOut !== undefined) throw unreadable("a row has money in and out");
  const main = moneyIn ?? moneyOut;
  const rows: StatementRow[] = [];
  if (main !== undefined) {
    const before = fee === undefined ? balance : money(balance.cents - fee.cents);
    rows.push({ date: row.date, description, amount: main, balance: before, bankCategory, isFee: false });
  }
  if (fee !== undefined) {
    rows.push({
      date: row.date,
      description: main === undefined ? description : `${FEE_PART_PREFIX}${description}`,
      amount: fee,
      balance,
      bankCategory: main === undefined ? bankCategory : "Fees",
      isFee: true,
    });
  }
  return rows;
}

export class CapitecPdfParser implements StatementParser {
  readonly bankId = CAPITEC_BANK_ID;

  canParse(pages: readonly StatementPage[]): boolean {
    const isCapitec = pages.some((page) => page.items.some((item) => MARKER.test(item.text)));
    return isCapitec && pages.some((page) => toLines(page).some((line) => headerColumns(line) !== null));
  }

  parse(pages: readonly StatementPage[]): ParsedStatement {
    const summary = summaryLines(pages);
    const bankRows = readTransactionTable(pages);
    if (bankRows.length === 0) throw unreadable("no transactions found");
    return {
      bankId: CAPITEC_BANK_ID,
      bankName: "Capitec",
      accountNumber: readAccountNumber(summary),
      periodStart: required(valueAfter(summary, /^from date:?/i, parseDate), "start date"),
      periodEnd: required(valueAfter(summary, /^to date:?/i, parseDate), "end date"),
      totals: readTotals(summary),
      rows: bankRows.flatMap(toStatementRows),
      statementLineCount: bankRows.length,
    };
  }
}
