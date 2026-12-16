import { FEE_PART_PREFIX, type MerchantNormaliser } from "@checkzy/core";

/** The cleaned merchant name for a row ("Kwikspar"); a fee part reads "Fee: Kwikspar"; the statement text when no name is left. */
export function displayName(description: string, merchants: MerchantNormaliser): string {
  if (description.startsWith(FEE_PART_PREFIX)) {
    const merchant = merchants.merchantName(description.slice(FEE_PART_PREFIX.length));
    return merchant === "" ? description : `${FEE_PART_PREFIX}${merchant}`;
  }
  const merchant = merchants.merchantName(description);
  return merchant === "" ? description : merchant;
}
