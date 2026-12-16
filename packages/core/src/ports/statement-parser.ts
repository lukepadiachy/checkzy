import type { ParsedStatement, StatementPage } from "../domain/statement-import";

export type { PositionedText, StatementPage } from "../domain/statement-import";

/** One implementation per bank (Strategy). A new bank is a new class plus registration, not an edit. */
export interface StatementParser {
  readonly bankId: string;
  /** Cheap layout check: true only when this bank's markers are on the pages. */
  canParse(pages: readonly StatementPage[]): boolean;
  /** Reads the statement; throws StatementImportError("unreadable") on an unexpected layout (never with statement text). */
  parse(pages: readonly StatementPage[]): ParsedStatement;
}
