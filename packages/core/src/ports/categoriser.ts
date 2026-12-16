import type { StatementRow } from "../domain/statement-import";
import type { Categorisation } from "../domain/transaction";

/** One link in the categorisation chain. Returns null to pass to the next link. */
export interface Categoriser {
  categorise(row: StatementRow): Promise<Categorisation | null>;
}
