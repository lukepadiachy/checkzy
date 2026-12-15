import type { CategoryId, RawTransaction } from "../domain/transaction";

/** One link in the categorisation chain. Returns null to pass to the next link. */
export interface Categoriser {
  categorise(transaction: RawTransaction): Promise<CategoryId | null>;
}
