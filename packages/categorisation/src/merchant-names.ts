import type { MerchantNormaliser } from "@checkzy/core";
import { normalise } from "./phrase-matcher";

/*
 * Merchant names from Capitec and FNB descriptions, in this order:
 * 1. Drop the transaction-type label: "Card Purchase: ", "Recurring Card Purchase: ", "Debit Order: ",
 *    the older all-caps forms ("POS PURCHASE "), and FNB's, which have no colon ("FNB App Payment To ").
 * 2. Drop bracketed parts ("(Card 1234)") and any word with a digit or "*" (card and store numbers, refs).
 * 3. A known South African brand at the start wins: "Checkers Hyper Rosebank" is "Checkers".
 * 4. Otherwise drop trailing branch and place words ("Sample Bakery Sandton Mall" is "Sample Bakery").
 * 5. ALL-CAPS names become Title Case.
 */

const TYPE_LABEL = /^[a-z][a-z &'-]{1,40}:\s*/i;
const CAPS_TYPE_PREFIXES = ["POS PURCHASE", "RECURRING CARD PURCHASE", "RECURRING CARD", "DEBIT ORDER", "CARD PURCHASE"];
const FNB_TYPE_PREFIX =
  /^(?:(?:POS|Fuel) Purchase|DebiCheck|Internal Debit Order|Magtape (?:Debit|Credit)|Rtc Credit|FNB OB Pmt|Int-Banking Pmt Frm|Scheduled Payment To|(?:FNB App (?:Payment|Transfer)|Internet (?:Pmt|Trf)) (?:To|From)) /;
const BRACKETED = /\([^)]*\)/g;
const NOISE_WORD = /[\d*#]/;

/** Normalised brand phrase (as `normalise` writes it) to display name; the longest phrase wins. */
const BRANDS: Readonly<Record<string, string>> = {
  "checkers": "Checkers",
  "checkershyper": "Checkers",
  "shoprite": "Shoprite",
  "usave": "Usave",
  "pick n pay": "Pick n Pay",
  "picknpay": "Pick n Pay",
  "pnp": "Pick n Pay",
  "woolworths": "Woolworths",
  "woolies": "Woolworths",
  "spar": "Spar",
  "superspar": "Spar",
  "kwikspar": "Kwikspar",
  "food lovers": "Food Lover's Market",
  "makro": "Makro",
  "boxer": "Boxer",
  "engen": "Engen",
  "shell": "Shell",
  "sasol": "Sasol",
  "bp": "BP",
  "caltex": "Caltex",
  "astron": "Astron",
  "totalenergies": "TotalEnergies",
  "uber eats": "Uber Eats",
  "ubereats": "Uber Eats",
  "uber": "Uber",
  "bolt": "Bolt",
  "mr d": "Mr D",
  "takealot": "Takealot",
  "netflix": "Netflix",
  "spotify": "Spotify",
  "showmax": "Showmax",
  "dstv": "DStv",
  "youtube": "YouTube",
  "apple com": "Apple",
  "google": "Google",
  "virgin active": "Virgin Active",
  "dis chem": "Dis-Chem",
  "dischem": "Dis-Chem",
  "clicks": "Clicks",
  "kfc": "KFC",
  "mcdonalds": "McDonald's",
  "nandos": "Nando's",
  "steers": "Steers",
  "debonairs": "Debonairs",
  "vodacom": "Vodacom",
  "mtn": "MTN",
  "cell c": "Cell C",
  "telkom": "Telkom",
  "mr price": "Mr Price",
  "pep": "PEP",
  "ackermans": "Ackermans",
  "game": "Game",
};

/** Words that end Capitec card descriptions after the merchant: branches, malls, places. */
const PLACE_WORDS = new Set([
  "za", "sa", "rsa", "jhb", "cpt", "dbn", "pta", "mall", "centre", "center", "branch", "store",
  "johannesburg", "durban", "pretoria", "sandton", "rosebank", "randburg", "midrand", "centurion", "soweto",
  "bryanston", "fourways", "menlyn", "umhlanga", "bellville", "claremont", "stellenbosch", "gqeberha",
  "bloemfontein", "polokwane", "mbombela", "kimberley", "pietermaritzburg", "rustenburg", "germiston",
  "boksburg", "benoni", "roodepoort", "waterfront", "eastgate", "westgate", "northgate", "southgate",
  "greenstone", "cresta", "melrose", "clearwater", "woodlands", "brooklyn",
]);

const brandPhrases = Object.keys(BRANDS).sort((a, b) => b.length - a.length);

function stripTypeLabel(description: string): string {
  const capsPrefix = CAPS_TYPE_PREFIXES.find((prefix) => description.startsWith(`${prefix} `));
  if (capsPrefix !== undefined) return description.slice(capsPrefix.length + 1);
  return description.replace(FNB_TYPE_PREFIX, "").replace(TYPE_LABEL, "");
}

function knownBrand(words: readonly string[]): string | null {
  const padded = ` ${normalise(words.join(" "))} `;
  const phrase = brandPhrases.find((candidate) => padded.startsWith(` ${candidate} `));
  return phrase === undefined ? null : (BRANDS[phrase] ?? null);
}

function withoutTrailingPlaces(words: readonly string[]): string[] {
  const kept = [...words];
  // Always keep the first word: "Cape Union Mart" stays a name.
  while (kept.length > 1 && PLACE_WORDS.has(normalise(kept[kept.length - 1] ?? ""))) kept.pop();
  return kept;
}

function titleCaseIfShouting(name: string): string {
  if (name !== name.toUpperCase()) return name;
  return name.toLowerCase().replace(/(^|[\s-])\p{L}/gu, (letter) => letter.toUpperCase());
}

/** The merchant's display name from a bank description, or "" when there is none. */
export function merchantName(description: string): string {
  const words = stripTypeLabel(description.trim())
    .replace(BRACKETED, " ")
    .split(/\s+/)
    .filter((word) => word !== "" && word !== "-" && !NOISE_WORD.test(word));
  if (words.length === 0) return "";
  return knownBrand(words) ?? titleCaseIfShouting(withoutTrailingPlaces(words).join(" "));
}

export const merchantNormaliser: MerchantNormaliser = { merchantName };
