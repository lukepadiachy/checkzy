import type { OwnTransfers, TransferCandidate } from "../domain/own-transfers";

export interface TransferCandidateSource {
  /** Rows that could be a side of a transfer (TRANSFER_CATEGORIES or no category); empty with fewer than two accounts. */
  candidates(): Promise<readonly TransferCandidate[]>;
}

/** Which transactions moved money between the user's own accounts, over the whole history. */
export interface OwnTransferLookup {
  find(): Promise<OwnTransfers>;
}
