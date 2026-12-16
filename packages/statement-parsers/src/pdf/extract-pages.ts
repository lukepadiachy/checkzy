import { StatementImportError, type CancelSignal, type PositionedText, type StatementPage } from "@checkzy/core";

// pdfjs is passed in (worker or Node), so this package has no runtime dependency on it.

export interface PdfPageLike {
  getViewport(options: { scale: number }): { readonly height: number };
  getTextContent(): Promise<{ readonly items: readonly unknown[] }>;
  cleanup(): unknown;
}

export interface PdfDocumentLike {
  readonly numPages: number;
  getPage(pageNumber: number): Promise<PdfPageLike>;
}

export interface OpenedPdf {
  readonly document: PdfDocumentLike;
  /** Frees pdfjs's resources (the loading task's destroy). */
  close(): Promise<void>;
}

/** Opens the PDF with pdfjs; rejects with pdfjs's own error and frees what it opened. */
export type OpenPdf = (data: Uint8Array, password: string | undefined) => Promise<OpenedPdf>;

export interface ExtractOptions {
  /** Used for this one attempt only. Never stored or logged. */
  readonly password?: string;
  readonly signal?: CancelSignal;
  readonly onPage?: (pagesRead: number, pageCount: number) => void;
}

/** pdfjs PasswordException code for a wrong password (PasswordResponses.INCORRECT_PASSWORD). */
const INCORRECT_PASSWORD = 2;

type PdfTextItem = { readonly str: string; readonly transform: readonly number[]; readonly width: number; readonly height: number };

function isTextItem(item: unknown): item is PdfTextItem {
  if (typeof item !== "object" || item === null) return false;
  const candidate = item as Partial<Record<keyof PdfTextItem, unknown>>;
  return (
    typeof candidate.str === "string" &&
    Array.isArray(candidate.transform) &&
    typeof candidate.width === "number" &&
    typeof candidate.height === "number"
  );
}

/** pdfjs failures as stable import errors. The PDF's own content never reaches the message. */
export function toImportError(error: unknown): StatementImportError {
  if (error instanceof StatementImportError) return error;
  const { name, code } = (typeof error === "object" && error !== null ? error : {}) as { name?: unknown; code?: unknown };
  if (name === "PasswordException") {
    return code === INCORRECT_PASSWORD
      ? new StatementImportError("password-incorrect", "The PDF password did not work.")
      : new StatementImportError("password-required", "The PDF needs a password.");
  }
  return new StatementImportError("unreadable", "The PDF could not be read.");
}

function throwIfCancelled(signal: CancelSignal | undefined): void {
  if (signal?.aborted === true) throw new StatementImportError("cancelled", "The import was cancelled.");
}

/** Every page's non-blank text runs, with y measured from the top of the page. */
export async function extractPages(open: OpenPdf, data: Uint8Array, options: ExtractOptions = {}): Promise<StatementPage[]> {
  throwIfCancelled(options.signal);
  let opened: OpenedPdf;
  try {
    opened = await open(data, options.password);
  } catch (error) {
    throw toImportError(error);
  }
  const { document } = opened;
  try {
    const pages: StatementPage[] = [];
    for (let pageNumber = 1; pageNumber <= document.numPages; pageNumber += 1) {
      throwIfCancelled(options.signal);
      const page = await document.getPage(pageNumber);
      const { height } = page.getViewport({ scale: 1 });
      const content = await page.getTextContent();
      const items: PositionedText[] = content.items.filter(isTextItem).flatMap((item) => {
        const text = item.str.trim();
        const [, , , , x = 0, baseline = 0] = item.transform;
        return text === "" ? [] : [{ text, x, y: height - baseline, width: item.width, height: item.height }];
      });
      page.cleanup();
      pages.push({ items });
      options.onPage?.(pageNumber, document.numPages);
    }
    return pages;
  } catch (error) {
    throw toImportError(error);
  } finally {
    await opened.close();
  }
}
