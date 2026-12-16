import { money } from "./money";
import type { CategoryId, IsoDate, Transaction } from "./transaction";

let sequence = 0;

/** A synthetic transaction for unit tests (not exported from the package). */
export function tx(date: IsoDate, cents: number, categoryId: CategoryId | null, description = "Sample Shop"): Transaction {
  sequence += 1;
  return {
    id: `t-${String(sequence)}`,
    date,
    description,
    amount: money(cents),
    balance: null,
    categoryId,
    categorySource: categoryId === null ? null : "rule",
    statementId: null,
  };
}
