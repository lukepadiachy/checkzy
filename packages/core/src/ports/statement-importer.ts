import type { CancelSignal } from "../domain/cancel-signal";
import type { ImportProgress, ImportSummary } from "../domain/statement-import";

/** A statement file from the file picker or "Share to Checkzy". */
export interface PickedStatementFile {
  readonly name: string;
  readonly sizeBytes: number;
  readBytes(): Promise<ArrayBuffer>;
}

export interface ImportRequest {
  readonly bytes: Uint8Array;
  /** For an encrypted PDF: used for this attempt only, never stored or logged. */
  readonly password?: string;
  /** Cancel: the import stops and saves nothing. */
  readonly signal?: CancelSignal;
  readonly onProgress?: (progress: ImportProgress) => void;
}

/** The ImportStatement use case; rejects with a StatementImportError whose code picks the screen. */
export interface StatementImporter {
  importStatement(request: ImportRequest): Promise<ImportSummary>;
}
