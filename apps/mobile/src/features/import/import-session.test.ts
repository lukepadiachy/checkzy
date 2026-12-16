import { money, StatementImportError, type ImportRequest, type ImportSummary, type StatementImporter } from "@checkzy/core";
import { describe, expect, it, vi } from "vitest";
import { createImportSession, nextProgress, type ProgressView } from "./import-session";

const SUMMARY = {
  bankName: "Capitec",
  transactionCount: 2,
  newTransactionCount: 2,
  moneyIn: money(100),
  moneyOut: money(-50),
  fees: money(-1),
  categorisedCount: 2,
  statement: {
    id: "s1",
    bankId: "capitec",
    periodStart: "2026-11-01",
    periodEnd: "2026-11-30",
    importedAt: "2026-12-01T00:00:00.000Z",
    accountRef: null,
    fileSha256: null,
    transactionCount: 2,
  },
  recurring: null,
} satisfies ImportSummary;

function file(bytes = [0x25, 0x50]) {
  return { name: "statement.pdf", sizeBytes: bytes.length, readBytes: () => Promise.resolve(new Uint8Array(bytes).buffer) };
}

/** Each call waits until the test settles it. */
function scriptedImporter() {
  const calls: { request: ImportRequest; resolve: (s: ImportSummary) => void; reject: (e: unknown) => void }[] = [];
  const importer: StatementImporter = {
    importStatement: (request) =>
      new Promise((resolve, reject) => {
        calls.push({ request, resolve, reject });
      }),
  };
  return { importer, calls };
}

const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

describe("import session", () => {
  it("runs a picked file to the result", async () => {
    const { importer, calls } = scriptedImporter();
    const session = createImportSession(importer);
    const listener = vi.fn();
    session.subscribe(listener);

    session.start(file());
    await flush();
    expect(session.getState()).toMatchObject({ status: "running", file: { name: "statement.pdf" } });

    calls[0]?.resolve(SUMMARY);
    await flush();
    expect(session.getState()).toEqual({ status: "done", file: { name: "statement.pdf", sizeBytes: 2 }, summary: SUMMARY });
    expect(listener).toHaveBeenCalled();
  });

  it("waits for a password, keeps the file for the retry, and never stores the password", async () => {
    const { importer, calls } = scriptedImporter();
    const session = createImportSession(importer);
    session.start(file());
    await flush();

    calls[0]?.reject(new StatementImportError("password-required", "x"));
    await flush();
    expect(session.getState()).toMatchObject({ status: "needs-password", wrongPassword: false });

    session.unlock("guess");
    calls[1]?.reject(new StatementImportError("password-incorrect", "x"));
    await flush();
    expect(session.getState()).toMatchObject({ status: "needs-password", wrongPassword: true });

    session.unlock("right");
    expect(calls[2]?.request).toMatchObject({ password: "right", bytes: calls[0]?.request.bytes });
    expect(JSON.stringify(session.getState())).not.toContain("right");
  });

  it("Cancel aborts the import and ignores whatever it finishes with", async () => {
    const { importer, calls } = scriptedImporter();
    const session = createImportSession(importer);
    session.start(file());
    await flush();

    session.reset();
    calls[0]?.resolve(SUMMARY);
    await flush();

    expect(calls[0]?.request.signal?.aborted).toBe(true);
    expect(session.getState()).toEqual({ status: "idle" });
  });

  it("Cancel while saving keeps the import, and its result still shows", async () => {
    const { importer, calls } = scriptedImporter();
    const session = createImportSession(importer);
    session.start(file());
    await flush();
    calls[0]?.request.onProgress?.({ step: "saving" });

    session.reset();
    expect(session.getState()).toMatchObject({ status: "running", progress: { saving: true } });
    expect(calls[0]?.request.signal?.aborted).toBe(false);

    calls[0]?.resolve(SUMMARY);
    await flush();
    expect(session.getState()).toMatchObject({ status: "done", summary: SUMMARY });
  });

  it("a save that fails after Cancel still shows the problem", async () => {
    const { importer, calls } = scriptedImporter();
    const session = createImportSession(importer);
    session.start(file());
    await flush();
    calls[0]?.request.onProgress?.({ step: "saving" });

    session.reset();
    calls[0]?.reject(new Error("disk full"));
    await flush();

    expect(session.getState()).toMatchObject({ status: "problem", reason: "failed" });
  });

  it("a new file or a problem cannot replace an import that is saving", async () => {
    const { importer, calls } = scriptedImporter();
    const session = createImportSession(importer);
    session.start(file());
    await flush();
    calls[0]?.request.onProgress?.({ step: "saving" });

    session.start({ ...file(), name: "second.pdf" });
    session.showProblem("unsupported");
    await flush();
    expect(calls).toHaveLength(1);

    calls[0]?.resolve(SUMMARY);
    await flush();
    expect(session.getState()).toMatchObject({ status: "done", file: { name: "statement.pdf" } });

    session.reset();
    expect(session.getState()).toEqual({ status: "idle" });
  });

  it("a new file replaces one still importing", async () => {
    const { importer, calls } = scriptedImporter();
    const session = createImportSession(importer);
    session.start(file());
    await flush();
    session.start({ ...file(), name: "second.pdf" });
    await flush();

    calls[0]?.reject(new StatementImportError("unsupported", "x"));
    await flush();

    expect(session.getState()).toMatchObject({ status: "running", file: { name: "second.pdf" } });
  });

  it.each([
    ["duplicate", "duplicate"],
    ["totals-mismatch", "totals-mismatch"],
    ["unsupported", "unsupported"],
  ] as const)("a %s error shows that problem", async (code, reason) => {
    const { importer, calls } = scriptedImporter();
    const session = createImportSession(importer);
    session.start(file());
    await flush();

    calls[0]?.reject(new StatementImportError(code, "x"));
    await flush();

    expect(session.getState()).toMatchObject({ status: "problem", reason });
  });

  it("an unexpected error is a general failure", async () => {
    const { importer, calls } = scriptedImporter();
    const session = createImportSession(importer);
    session.start(file());
    await flush();

    calls[0]?.reject(new Error("disk full"));
    await flush();

    expect(session.getState()).toMatchObject({ status: "problem", reason: "failed" });
  });

  it("a file too big for a statement is never read", () => {
    const readBytes = vi.fn();
    const session = createImportSession(scriptedImporter().importer);

    session.start({ name: "huge.pdf", sizeBytes: 50 * 1024 * 1024, readBytes });

    expect(session.getState()).toMatchObject({ status: "problem", reason: "too-large" });
    expect(readBytes).not.toHaveBeenCalled();
  });
});

describe("progress", () => {
  const start: ProgressView = { step: "reading", percent: 0, pageCount: null, bankName: null, found: null, categorised: 0, recurringFound: null, saving: false };

  it("moves through the four steps and only forwards", () => {
    let view = nextProgress(start, { step: "reading", pagesRead: 2, pageCount: 4 });
    expect(view).toMatchObject({ step: "reading", percent: 20, pageCount: 4 });
    view = nextProgress(view, { step: "finding", pageCount: 4, bankName: "Capitec" });
    expect(view).toMatchObject({ step: "finding", percent: 45, bankName: "Capitec" });
    view = nextProgress(view, { step: "categorising", done: 50, total: 100, found: 100 });
    expect(view).toMatchObject({ step: "categorising", percent: 73, found: 100, categorised: 50 });
    view = nextProgress(view, { step: "subscriptions", found: null });
    expect(view).toMatchObject({ step: "subscriptions", percent: 96, recurringFound: null, saving: false });
    view = nextProgress(view, { step: "subscriptions", found: 9 });
    expect(view).toMatchObject({ step: "subscriptions", percent: 98, recurringFound: 9, saving: false });
    view = nextProgress(view, { step: "saving" });
    expect(view).toMatchObject({ step: "subscriptions", percent: 99, saving: true });
  });
});
