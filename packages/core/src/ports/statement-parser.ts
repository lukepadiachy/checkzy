import type { RawTransaction } from "../domain/transaction";

/** A run of text on a statement page with its position, as pdfjs reports it. */
export interface PositionedText {
  readonly text: string;
  readonly x: number;
  readonly y: number;
}

export interface StatementPage {
  readonly items: readonly PositionedText[];
}

/** One implementation per bank (Strategy). A new bank is a new class, not an edit. */
export interface StatementParser {
  readonly bankId: string;
  canParse(pages: readonly StatementPage[]): boolean;
  parse(pages: readonly StatementPage[]): readonly RawTransaction[];
}
