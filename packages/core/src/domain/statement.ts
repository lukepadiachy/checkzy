import type { IsoDate } from "./transaction";

/** One imported bank statement. Its transactions point back to it by id. */
export interface Statement {
  readonly id: string;
  /** Which parser read it, e.g. "capitec". */
  readonly bankId: string;
  readonly periodStart: IsoDate;
  readonly periodEnd: IsoDate;
  /** ISO 8601 date-time of the import. */
  readonly importedAt: string;
  /** SHA-256 of bank id + account number, so "same account, same period" is found without storing the number. */
  readonly accountRef: string | null;
  /** SHA-256 of the PDF's bytes: the same file imported twice is found at once. */
  readonly fileSha256: string | null;
  /** How many transactions the import saved from this file. */
  readonly transactionCount: number;
}
