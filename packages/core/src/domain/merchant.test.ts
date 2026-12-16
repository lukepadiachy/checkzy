import { describe, expect, it } from "vitest";
import type { MerchantNormaliser } from "../ports/merchant-normaliser";
import { merchantKey } from "./merchant";

/* Everything here is invented test data. */

const firstWord: MerchantNormaliser = { merchantName: (description) => description.split(" ").slice(1, 2).join(" ") };

describe("merchantKey", () => {
  it("is the merchant name in lower case", () => {
    expect(merchantKey("POS KWIKSPAR SAMPLE", firstWord)).toBe("kwikspar");
  });

  it("is the same for different branches of one merchant", () => {
    expect(merchantKey("POS Kwikspar Sample", firstWord)).toBe(merchantKey("POS KWIKSPAR OTHER", firstWord));
  });

  it("is null for the fee part of a row: the fee is the bank's, not the merchant's", () => {
    expect(merchantKey("Fee: POS KWIKSPAR SAMPLE", firstWord)).toBeNull();
  });

  it("is null when the description names no merchant", () => {
    expect(merchantKey("0000", firstWord)).toBeNull();
  });
});
