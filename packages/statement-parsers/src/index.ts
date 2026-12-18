import type { StatementParser } from "@checkzy/core";
import { CapitecPdfParser } from "./capitec/capitec-parser";
import { FnbPdfParser } from "./fnb/fnb-parser";

export { CAPITEC_BANK_ID, CapitecPdfParser } from "./capitec/capitec-parser";
export { FNB_BANK_ID, FnbPdfParser } from "./fnb/fnb-parser";
export { extractPages, toImportError } from "./pdf/extract-pages";
export type { ExtractOptions, OpenedPdf, OpenPdf, PdfDocumentLike, PdfPageLike } from "./pdf/extract-pages";

/** Parser registry (Strategy): the first parser that recognises the statement reads it. */
export function createStatementParsers(): readonly StatementParser[] {
  return [new CapitecPdfParser(), new FnbPdfParser()];
}
