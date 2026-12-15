import type { IsoDate, Transaction } from "../domain/transaction";

export interface TransactionRepository {
  saveAll(transactions: readonly Transaction[]): Promise<void>;
  /** Transactions dated from `from` to `to`, both inclusive. */
  listBetween(from: IsoDate, to: IsoDate): Promise<readonly Transaction[]>;
}
