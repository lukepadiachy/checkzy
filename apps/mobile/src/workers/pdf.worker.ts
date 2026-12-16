// Runs pdfjs inside this Web Worker: importing its worker module first makes pdfjs parse in this thread, not a nested worker.
import "pdfjs-dist/legacy/build/pdf.worker.mjs";
import { extractPages, toImportError, type OpenPdf } from "@checkzy/statement-parsers";
import { getDocument } from "pdfjs-dist/legacy/build/pdf.mjs";
import type { PdfWorkerRequest, PdfWorkerResponse } from "./pdf-worker-protocol";

interface WorkerScope {
  onmessage: ((event: MessageEvent<PdfWorkerRequest>) => void) | null;
  postMessage(message: PdfWorkerResponse): void;
}

const scope = self as unknown as WorkerScope;

const openPdf: OpenPdf = async (data, password) => {
  const task = getDocument({ data, verbosity: 0, ...(password === undefined ? {} : { password }) });
  try {
    return { document: await task.promise, close: () => task.destroy() };
  } catch (error) {
    await task.destroy();
    throw error;
  }
};

scope.onmessage = ({ data: request }) => {
  const options = {
    ...(request.password === undefined ? {} : { password: request.password }),
    onPage: (pagesRead: number, pageCount: number) => {
      scope.postMessage({ type: "page", pagesRead, pageCount });
    },
  };
  extractPages(openPdf, new Uint8Array(request.bytes), options).then(
    (pages) => {
      scope.postMessage({ type: "done", pages });
    },
    (error: unknown) => {
      scope.postMessage({ type: "error", code: toImportError(error).code });
    },
  );
};
