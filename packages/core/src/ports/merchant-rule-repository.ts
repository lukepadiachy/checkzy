import type { MerchantRule } from "../domain/merchant";

/** The user's merchant rules ("Apply to all Kwikspar transactions"). */
export interface MerchantRuleRepository {
  list(): Promise<readonly MerchantRule[]>;
  findByMerchantKey(merchantKey: string): Promise<MerchantRule | null>;
  /** Inserts, or replaces the rule for the same merchant. Rejects an unknown category id. */
  save(rule: MerchantRule): Promise<void>;
  delete(merchantKey: string): Promise<void>;
}
