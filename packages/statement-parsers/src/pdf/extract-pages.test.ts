import { describe, expect, it, vi } from "vitest";
import { extractPages, toImportError, type OpenPdf } from "./extract-pages";

function fakePdf(pageCount: number): { open: OpenPdf; close: ReturnType<typeof vi.fn> } {
  const close = vi.fn(() => Promise.resolve());
  const open: OpenPdf = () =>
    Promise.resolve({
      close,
      document: {
        numPages: pageCount,
        getPage: (pageNumber: number) =>
          Promise.resolve({
            getViewport: () => ({ height: 800 }),
            getTextContent: () =>
              Promise.resolve({
                items: [
                  { str: ` Page ${pageNumber} `, transform: [1, 0, 0, 1, 10, 790], width: 30, height: 8 },
                  { str: "   ", transform: [1, 0, 0, 1, 50, 790], width: 5, height: 8 },
                  { type: "beginMarkedContent" },
                ],
              }),
            cleanup: () => true,
          }),
      },
    });
  return { open, close };
}

describe("extracting pages", () => {
  it("returns trimmed runs measured from the top of the page, and reports each page", async () => {
    const { open, close } = fakePdf(2);
    const onPage = vi.fn();

    const pages = await extractPages(open, new Uint8Array(), { onPage });

    expect(pages).toEqual([
      { items: [{ text: "Page 1", x: 10, y: 10, width: 30, height: 8 }] },
      { items: [{ text: "Page 2", x: 10, y: 10, width: 30, height: 8 }] },
    ]);
    expect(onPage.mock.calls).toEqual([
      [1, 2],
      [2, 2],
    ]);
    expect(close).toHaveBeenCalledOnce();
  });

  it("stops between pages when cancelled, and still frees the document", async () => {
    const { open, close } = fakePdf(3);
    const signal = { aborted: false, addEventListener: vi.fn(), removeEventListener: vi.fn() };

    const reading = extractPages(open, new Uint8Array(), {
      signal,
      onPage: () => {
        signal.aborted = true;
      },
    });

    await expect(reading).rejects.toMatchObject({ code: "cancelled" });
    expect(close).toHaveBeenCalledOnce();
  });
});

describe("pdfjs errors", () => {
  it.each([
    [{ name: "PasswordException", code: 1 }, "password-required"],
    [{ name: "PasswordException", code: 2 }, "password-incorrect"],
    [{ name: "InvalidPDFException" }, "unreadable"],
    [new Error("boom"), "unreadable"],
    ["odd", "unreadable"],
  ])("%o becomes %s", (error, code) => {
    expect(toImportError(error).code).toBe(code);
  });
});
