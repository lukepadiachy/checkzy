import type { RecurringSummary } from "../ports/recurring-summary-source";
import type { Money } from "./money";
import type { Statement } from "./statement";
import type { IsoDate } from "./transaction";

/** A run of text on a statement page, as the PDF reader reports it. */
export interface PositionedText {
  readonly text: string;
  /** Left edge, in PDF points from the left of the page. */
  readonly x: number;
  /** Baseline, in PDF points from the TOP of the page (so lower on the page is bigger). */
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

export interface StatementPage {
  readonly items: readonly PositionedText[];
}

/** One money movement from a statement. A row with a fee becomes two: the amount, then the fee. */
export interface StatementRow {
  readonly date: IsoDate;
  readonly description: string;
  /** Negative is money out. */
  readonly amount: Money;
  /** Running balance after this movement, when the statement shows one. */
  readonly balance: Money | null;
  /** The bank's own label for the row (Capitec prints one), used as a categorising hint. */
  readonly bankCategory: string | null;
  /** True for a bank fee (its own fee line, or the fee part of a row). */
  readonly isFee: boolean;
}

/** The statement's own printed totals, in Checkzy terms (money out excludes fees). */
export interface StatementTotals {
  readonly openingBalance: Money;
  readonly closingBalance: Money;
  /** Everything in, fees excluded. Zero or positive. */
  readonly moneyIn: Money;
  /** Everything out, fees excluded. Zero or negative. */
  readonly moneyOut: Money;
  /** Bank fees. Zero or negative. */
  readonly fees: Money;
}

export interface ParsedStatement {
  readonly bankId: string;
  /** Shown to the user, e.g. "Capitec". */
  readonly bankName: string;
  /** As printed; kept in memory only (the import stores a hash). */
  readonly accountNumber: string;
  readonly periodStart: IsoDate;
  readonly periodEnd: IsoDate;
  readonly totals: StatementTotals;
  /** Oldest first, in statement order. */
  readonly rows: readonly StatementRow[];
  /** Rows as the bank prints them (a row with a fee counts once). */
  readonly statementLineCount: number;
}

/** What the user sees on 07 Import result. */
export interface ImportSummary {
  readonly statement: Statement;
  readonly bankName: string;
  /** Transactions saved from this file (fee parts count as their own transaction). */
  readonly transactionCount: number;
  /** Of those, how many were not in Checkzy before (an overlapping statement adds fewer). */
  readonly newTransactionCount: number;
  readonly moneyIn: Money;
  readonly moneyOut: Money;
  readonly fees: Money;
  /** Transactions the rules gave a category; the rest show as "Needs a category". */
  readonly categorisedCount: number;
  /** Debit orders and subscriptions after this import (07's card); null when none are active. */
  readonly recurring: RecurringSummary | null;
}

/** The four steps on 06 Importing. */
export type ImportStep = "reading" | "finding" | "categorising" | "subscriptions";

export type ImportProgress =
  | { readonly step: "reading"; readonly pagesRead: number; readonly pageCount: number | null }
  | { readonly step: "finding"; readonly pageCount: number; readonly bankName: string }
  | { readonly step: "categorising"; readonly done: number; readonly total: number; readonly found: number }
  /** `found` is null while detection runs, then the number of active recurring charges. */
  | { readonly step: "subscriptions"; readonly found: number | null }
  /** Last event: the save has started and the import can no longer be cancelled. */
  | { readonly step: "saving" };

/** Why an import stopped: a stable code picks the screen; `message` is never shown and never holds statement text. */
export type ImportErrorCode =
  | "password-required"
  | "password-incorrect"
  | "unsupported"
  | "unreadable"
  | "totals-mismatch"
  | "duplicate"
  | "too-large"
  | "cancelled";

export class StatementImportError extends Error {
  override readonly name = "StatementImportError";

  constructor(
    readonly code: ImportErrorCode,
    message: string,
    /** For `duplicate`: the statement already imported, when one matches. */
    readonly existing: Statement | null = null,
  ) {
    super(message);
  }
}

export function isStatementImportError(error: unknown): error is StatementImportError {
  return error instanceof StatementImportError;
}
