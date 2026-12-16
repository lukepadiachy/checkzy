import type { Statement } from "../domain/statement";
import type { IsoDate, Transaction } from "../domain/transaction";

export interface StatementRepository {
  /** Inserts or replaces by id. */
  save(statement: Statement): Promise<void>;
  /** Newest period first. */
  list(): Promise<readonly Statement[]>;
  findByFileSha256(fileSha256: string): Promise<Statement | null>;
  /** The statement for exactly this account and period, if one was imported. */
  findByAccountAndPeriod(query: {
    readonly bankId: string;
    readonly accountRef: string;
    readonly periodStart: IsoDate;
    readonly periodEnd: IsoDate;
  }): Promise<Statement | null>;
  /** Statement and transactions in ONE database transaction; existing rows keep their category and statement. */
  saveImport(statement: Statement, transactions: readonly Transaction[]): Promise<void>;
  /** Deletes a statement in ONE transaction; its rows that another statement of the same account covers move to that statement. */
  remove(id: string): Promise<StatementRemoval>;
}

/** What deleting a statement did to its transactions. */
export interface StatementRemoval {
  readonly deletedTransactions: number;
  /** Rows kept because an overlapping statement of the same account also lists them. */
  readonly keptTransactions: number;
}
