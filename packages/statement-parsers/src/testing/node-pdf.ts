import { getDocument } from "pdfjs-dist/legacy/build/pdf.mjs";
import type { OpenPdf } from "../pdf/extract-pages";

/** Opens a PDF with pdfjs in Node, for tests (the app opens it inside its Web Worker). */
export const openPdfInNode: OpenPdf = async (data, password) => {
  const task = getDocument({ data, verbosity: 0, ...(password === undefined ? {} : { password }) });
  try {
    return { document: await task.promise, close: () => task.destroy() };
  } catch (error) {
    await task.destroy();
    throw error;
  }
};
