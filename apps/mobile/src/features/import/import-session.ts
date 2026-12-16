import {
  isStatementImportError,
  MAX_STATEMENT_BYTES,
  type ImportProgress,
  type ImportStep,
  type ImportSummary,
  type PickedStatementFile,
  type Statement,
  type StatementImporter,
} from "@checkzy/core";

export interface FileInfo {
  readonly name: string;
  readonly sizeBytes: number;
}

export interface ProgressView {
  readonly step: ImportStep;
  readonly percent: number;
  readonly pageCount: number | null;
  readonly bankName: string | null;
  readonly found: number | null;
  readonly categorised: number;
  /** Debit orders and subscriptions found; null until the check has run. */
  readonly recurringFound: number | null;
  /** The save has started: it can no longer be cancelled. */
  readonly saving: boolean;
}

export type ProblemReason = "unsupported" | "unreadable" | "totals-mismatch" | "duplicate" | "too-large" | "failed";

export type ImportState =
  | { readonly status: "idle" }
  | { readonly status: "running"; readonly file: FileInfo; readonly progress: ProgressView }
  | { readonly status: "needs-password"; readonly file: FileInfo; readonly wrongPassword: boolean }
  | { readonly status: "done"; readonly file: FileInfo; readonly summary: ImportSummary }
  | {
      readonly status: "problem";
      readonly file: FileInfo | null;
      readonly reason: ProblemReason;
      readonly existing: Statement | null;
    };

export interface ImportSession {
  readonly getState: () => ImportState;
  readonly subscribe: (listener: () => void) => () => void;
  /** Starts importing a picked or shared file, replacing anything in progress (ignored while one is saving). */
  start(file: PickedStatementFile): void;
  /** Retries the waiting encrypted file with a password (kept for this attempt only). */
  unlock(password: string): void;
  /** Shows a problem without importing (a shared file Android already turned away); ignored while one is saving. */
  showProblem(reason: ProblemReason): void;
  /** Cancel or leave: stops any import (nothing is saved) and goes back to idle; ignored while one is saving. */
  reset(): void;
}

const IDLE: ImportState = { status: "idle" };

const START: ProgressView = { step: "reading", percent: 0, pageCount: null, bankName: null, found: null, categorised: 0, recurringFound: null, saving: false };

/** Folds one progress event into what 06 Importing shows. */
export function nextProgress(view: ProgressView, event: ImportProgress): ProgressView {
  switch (event.step) {
    case "reading":
      return {
        ...view,
        step: "reading",
        pageCount: event.pageCount,
        percent: event.pageCount === null ? 2 : Math.round((40 * event.pagesRead) / event.pageCount),
      };
    case "finding":
      return { ...view, step: "finding", pageCount: event.pageCount, bankName: event.bankName, percent: 45 };
    case "categorising":
      return {
        ...view,
        step: "categorising",
        found: event.found,
        categorised: event.done,
        percent: 50 + Math.round((45 * event.done) / Math.max(1, event.total)),
      };
    case "subscriptions":
      return { ...view, step: "subscriptions", recurringFound: event.found, percent: event.found === null ? 96 : 98 };
    case "saving":
      return { ...view, step: "subscriptions", percent: 99, saving: true };
    default: {
      const unhandled: never = event;
      throw new Error(`Unhandled progress: ${String(unhandled)}`);
    }
  }
}

function problemReason(code: string): ProblemReason | "password-required" | "password-incorrect" | "cancelled" {
  switch (code) {
    case "unsupported":
    case "unreadable":
    case "totals-mismatch":
    case "duplicate":
    case "too-large":
    case "password-required":
    case "password-incorrect":
    case "cancelled":
      return code;
    default:
      return "failed";
  }
}

/** One import at a time. Bytes live in memory only while a password is awaited; the password is never kept. */
export function createImportSession(importer: StatementImporter): ImportSession {
  let state: ImportState = IDLE;
  let attempt = 0;
  let controller: AbortController | null = null;
  let pending: { file: FileInfo; bytes: Uint8Array } | null = null;
  /** The attempt whose save has started: its result must land, so nothing may replace it. */
  let committing: number | null = null;
  const listeners = new Set<() => void>();

  const set = (next: ImportState) => {
    state = next;
    for (const listener of listeners) listener();
  };

  const isCommitting = () => committing === attempt;

  const stopCurrent = () => {
    attempt += 1;
    controller?.abort();
    controller = null;
  };

  function run(file: FileInfo, bytes: Uint8Array, password?: string): void {
    const current = ++attempt;
    controller = new AbortController();
    let progress = START;
    set({ status: "running", file, progress });
    importer
      .importStatement({
        bytes,
        signal: controller.signal,
        ...(password === undefined ? {} : { password }),
        onProgress: (event) => {
          if (current !== attempt) return;
          if (event.step === "saving") committing = current;
          progress = nextProgress(progress, event);
          set({ status: "running", file, progress });
        },
      })
      .then(
        (summary) => {
          if (committing === current) committing = null;
          if (current !== attempt) return;
          pending = null;
          set({ status: "done", file, summary });
        },
        (error: unknown) => {
          if (committing === current) committing = null;
          if (current !== attempt) return;
          const reason = isStatementImportError(error) ? problemReason(error.code) : "failed";
          if (reason === "cancelled") return;
          if (reason === "password-required" || reason === "password-incorrect") {
            pending = { file, bytes };
            set({ status: "needs-password", file, wrongPassword: reason === "password-incorrect" });
            return;
          }
          pending = null;
          const existing = isStatementImportError(error) ? error.existing : null;
          set({ status: "problem", file, reason, existing });
        },
      );
  }

  return {
    getState: () => state,
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    start(picked) {
      if (isCommitting()) return;
      stopCurrent();
      pending = null;
      const file = { name: picked.name, sizeBytes: picked.sizeBytes };
      if (picked.sizeBytes > MAX_STATEMENT_BYTES) {
        set({ status: "problem", file, reason: "too-large", existing: null });
        return;
      }
      const current = attempt;
      set({ status: "running", file, progress: START });
      picked.readBytes().then(
        (buffer) => {
          if (current === attempt) run(file, new Uint8Array(buffer));
        },
        () => {
          if (current === attempt) set({ status: "problem", file, reason: "unreadable", existing: null });
        },
      );
    },
    unlock(password) {
      if (pending === null) return;
      run(pending.file, pending.bytes, password);
    },
    showProblem(reason) {
      if (isCommitting()) return;
      stopCurrent();
      pending = null;
      set({ status: "problem", file: null, reason, existing: null });
    },
    reset() {
      if (isCommitting()) return;
      stopCurrent();
      pending = null;
      set(IDLE);
    },
  };
}
