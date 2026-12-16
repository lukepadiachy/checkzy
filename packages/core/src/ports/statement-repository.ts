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
}
