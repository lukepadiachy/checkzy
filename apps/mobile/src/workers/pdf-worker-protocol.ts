import type { ImportErrorCode, StatementPage } from "@checkzy/core";

/** Main thread → worker. The password is used for this one attempt only. */
export interface PdfWorkerRequest {
  readonly bytes: ArrayBuffer;
  readonly password?: string;
}

/** Worker → main thread. Errors carry a stable code and never any PDF text. */
export type PdfWorkerResponse =
  | { readonly type: "page"; readonly pagesRead: number; readonly pageCount: number }
  | { readonly type: "done"; readonly pages: readonly StatementPage[] }
  | { readonly type: "error"; readonly code: ImportErrorCode };
