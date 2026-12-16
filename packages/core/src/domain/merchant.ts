import type { MerchantNormaliser } from "../ports/merchant-normaliser";
import type { CategoryId } from "./transaction";

/** Parsers prefix the fee part of a row with this ("Fee: Card Purchase: ..."); it is the bank's, not the merchant's. */
export const FEE_PART_PREFIX = "Fee: ";

/**
 * The key that groups one merchant's transactions ("kwikspar"), or null when the row has no
 * merchant (no name left, or the fee part of a row). Rules and "apply to all" match on it.
 */
export function merchantKey(description: string, normaliser: MerchantNormaliser): string | null {
  if (description.startsWith(FEE_PART_PREFIX)) return null;
  const name = normaliser.merchantName(description).trim();
  return name === "" ? null : name.toLocaleLowerCase("en-ZA");
}

/** "Always put <merchant> in <category>": made by "Apply to all", used by every later import. */
export interface MerchantRule {
  /** From `merchantKey`. */
  readonly merchantKey: string;
  /** Display name when the rule was made, e.g. "Kwikspar". */
  readonly merchantName: string;
  readonly categoryId: CategoryId;
}
