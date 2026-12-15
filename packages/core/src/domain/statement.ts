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
}
