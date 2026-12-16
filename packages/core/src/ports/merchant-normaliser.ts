/** Turns a bank description into the merchant's name ("Card Purchase: Engen Sandton (Card 1234)" is "Engen"). */
export interface MerchantNormaliser {
  /** The display name, or "" when the description names no merchant. */
  merchantName(description: string): string;
}
