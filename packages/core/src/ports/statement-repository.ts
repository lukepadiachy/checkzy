import type { Statement } from "../domain/statement";

export interface StatementRepository {
  /** Inserts or replaces by id. */
  save(statement: Statement): Promise<void>;
  /** Newest period first. */
  list(): Promise<readonly Statement[]>;
}
