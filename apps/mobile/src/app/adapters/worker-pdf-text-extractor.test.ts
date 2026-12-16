import { describe, expect, it, vi } from "vitest";
import type { PdfWorkerRequest, PdfWorkerResponse } from "../../workers/pdf-worker-protocol";
import { createWorkerPdfTextExtractor } from "./worker-pdf-text-extractor";

/** Stands in for the pdfjs Web Worker: the test plays its replies. */
function fakeWorker() {
  const worker = {
    onmessage: null as ((event: MessageEvent<PdfWorkerResponse>) => void) | null,
    onerror: null as (() => void) | null,
    postMessage: vi.fn<(request: PdfWorkerRequest, transfer: Transferable[]) => void>(),
    terminate: vi.fn(),
    reply(data: unknown) {
      worker.onmessage?.({ data } as MessageEvent<PdfWorkerResponse>);
    },
  };
  return worker;
}

function extractorWith(worker: ReturnType<typeof fakeWorker>) {
  return createWorkerPdfTextExtractor(() => worker as unknown as Worker);
}

describe("PDF reading in a Web Worker", () => {
  it("sends a copy of the bytes, reports pages and resolves with the text", async () => {
    const worker = fakeWorker();
    const onPage = vi.fn();
    const bytes = new Uint8Array([1, 2, 3]);

    const reading = extractorWith(worker).extract(bytes, { onPage });
    worker.reply({ type: "page", pagesRead: 1, pageCount: 1 });
    worker.reply({ type: "done", pages: [{ items: [] }] });

    await expect(reading).resolves.toEqual([{ items: [] }]);
    expect(onPage).toHaveBeenCalledWith(1, 1);
    expect(bytes).toEqual(new Uint8Array([1, 2, 3]));
    expect(worker.postMessage.mock.calls[0]?.[0]).not.toHaveProperty("password");
    expect(worker.terminate).toHaveBeenCalledOnce();
  });

  it("ignores pdfjs's own messages from inside the worker", async () => {
    const worker = fakeWorker();

    const reading = extractorWith(worker).extract(new Uint8Array([1]));
    worker.reply({ sourceName: "worker", targetName: "main", action: "ready" });
    worker.reply({ type: "done", pages: [] });

    await expect(reading).resolves.toEqual([]);
  });

  it("passes the password for this attempt and maps the worker's error code", async () => {
    const worker = fakeWorker();

    const reading = extractorWith(worker).extract(new Uint8Array([1]), { password: "sample" });
    worker.reply({ type: "error", code: "password-incorrect" });

    await expect(reading).rejects.toMatchObject({ code: "password-incorrect" });
    expect(worker.postMessage.mock.calls[0]?.[0]).toMatchObject({ password: "sample" });
  });

  it("Cancel terminates the worker", async () => {
    const worker = fakeWorker();
    const controller = new AbortController();

    const reading = extractorWith(worker).extract(new Uint8Array([1]), { signal: controller.signal });
    controller.abort();

    await expect(reading).rejects.toMatchObject({ code: "cancelled" });
    expect(worker.terminate).toHaveBeenCalledOnce();
  });

  it("a crashed worker is an unreadable PDF", async () => {
    const worker = fakeWorker();

    const reading = extractorWith(worker).extract(new Uint8Array([1]));
    worker.onerror?.();

    await expect(reading).rejects.toMatchObject({ code: "unreadable" });
  });
});
