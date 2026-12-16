import type { CancelSignal } from "../domain/cancel-signal";
import type { StatementPage } from "../domain/statement-import";

export interface PdfTextOptions {
  /** For an encrypted PDF. Used for this one attempt only: never stored or logged. */
  readonly password?: string;
  /** Aborting stops the reading and rejects with StatementImportError("cancelled"). */
  readonly signal?: CancelSignal;
  readonly onPage?: (pagesRead: number, pageCount: number) => void;
}

/** Reads each page's positioned text; rejects with StatementImportError (password-required/-incorrect, unreadable, cancelled). */
export interface PdfTextExtractor {
  extract(bytes: Uint8Array, options?: PdfTextOptions): Promise<readonly StatementPage[]>;
}
