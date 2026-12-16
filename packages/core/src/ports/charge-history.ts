import type { Charge } from "../domain/recurring";
import type { IsoDate } from "../domain/transaction";

/** The money-out history recurring detection reads. */
export interface ChargeHistory {
  /** Money-out rows with a merchant from `from` on, oldest first; NOT_RECURRING_CATEGORIES are left out. */
  chargesSince(from: IsoDate): Promise<readonly Charge[]>;
  /** Changes whenever any stored data changes, so a cached detection knows it is stale. */
  revision(): Promise<number>;
}
