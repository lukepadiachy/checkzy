import type { PickedStatementFile } from "./statement-importer";

/** A PDF shared into Checkzy; one Android turned away arrives as `rejected`. */
export type SharedStatement =
  | { readonly kind: "file"; readonly file: PickedStatementFile }
  | { readonly kind: "rejected"; readonly reason: "not-pdf" | "too-large" | "unreadable" };

export interface SharedStatementSource {
  /** Calls `onShared` for each shared PDF (cold start included); resolves to an unsubscribe. */
  listen(onShared: (shared: SharedStatement) => void): Promise<() => void>;
}
