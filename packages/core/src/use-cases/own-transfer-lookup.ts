import { matchOwnTransfers, type OwnTransfers } from "../domain/own-transfers";
import type { ChargeHistory } from "../ports/charge-history";
import type { OwnTransferLookup, TransferCandidateSource } from "../ports/own-transfers";

export interface OwnTransferLookupDeps {
  readonly source: TransferCandidateSource;
  readonly history: Pick<ChargeHistory, "revision">;
}

/** Own transfers computed on read and kept until the data changes. */
export function createOwnTransferLookup({ source, history }: OwnTransferLookupDeps): OwnTransferLookup {
  let cached: { readonly revision: number; readonly transfers: Promise<OwnTransfers> } | null = null;
  return {
    async find() {
      const revision = await history.revision();
      if (cached?.revision !== revision) {
        const transfers = source.candidates().then(matchOwnTransfers);
        // A failed read is not kept, so the next one tries again.
        transfers.catch(() => {
          if (cached?.transfers === transfers) cached = null;
        });
        cached = { revision, transfers };
      }
      return cached.transfers;
    },
  };
}
