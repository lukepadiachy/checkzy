import { StatementImportError, type PdfTextExtractor } from "@checkzy/core";
import type { PdfWorkerRequest, PdfWorkerResponse } from "../../workers/pdf-worker-protocol";

/** Matches the pdf.worker.ts error codes to user-safe messages (no PDF text ever crosses). */
const MESSAGES: Partial<Record<StatementImportError["code"], string>> = {
  "password-required": "The PDF needs a password.",
  "password-incorrect": "The PDF password did not work.",
};

export type WorkerFactory = () => Worker;

const RESPONSE_TYPES = new Set(["page", "done", "error"]);

function isResponse(data: unknown): data is PdfWorkerResponse {
  return typeof data === "object" && data !== null && RESPONSE_TYPES.has((data as { type?: unknown }).type as string);
}

/** The real worker, created only when a PDF is read (the browser tests never start one). */
export const createPdfWorker: WorkerFactory = () =>
  new Worker(new URL("../../workers/pdf.worker.ts", import.meta.url), { type: "module", name: "pdf-text" });

/** One worker per PDF: Cancel terminates it, which stops pdfjs mid-page. */
export function createWorkerPdfTextExtractor(createWorker: WorkerFactory = createPdfWorker): PdfTextExtractor {
  return {
    extract(bytes, options = {}) {
      const { signal, password, onPage } = options;
      if (signal?.aborted === true) return Promise.reject(new StatementImportError("cancelled", "The import was cancelled."));
      return new Promise((resolve, reject) => {
        const worker = createWorker();
        const finish = () => {
          worker.terminate();
          signal?.removeEventListener("abort", onAbort);
        };
        function onAbort() {
          finish();
          reject(new StatementImportError("cancelled", "The import was cancelled."));
        }
        signal?.addEventListener("abort", onAbort, { once: true });
        worker.onmessage = ({ data }: MessageEvent<unknown>) => {
          // pdfjs's own worker module also greets the main thread ("ready"): only our protocol counts.
          if (!isResponse(data)) return;
          if (data.type === "page") {
            onPage?.(data.pagesRead, data.pageCount);
            return;
          }
          finish();
          if (data.type === "done") resolve(data.pages);
          else reject(new StatementImportError(data.code, MESSAGES[data.code] ?? "The PDF could not be read."));
        };
        worker.onerror = () => {
          finish();
          reject(new StatementImportError("unreadable", "The PDF reader stopped."));
        };
        // A copy goes to the worker, so the caller's bytes stay usable for a password retry.
        const copy = bytes.slice().buffer;
        const request: PdfWorkerRequest = password === undefined ? { bytes: copy } : { bytes: copy, password };
        worker.postMessage(request, [copy]);
      });
    },
  };
}
