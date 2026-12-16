import { merchantNormaliser } from "@checkzy/categorisation";
import { describe, expect, it } from "vitest";
import { displayName } from "./display-name";

/* Everything here is invented test data. */

describe("displayName", () => {
  it("is the cleaned merchant name", () => {
    expect(displayName("POS PURCHASE KWIKSPAR SAMPLE 0000*0000", merchantNormaliser)).toBe("Kwikspar");
  });

  it("keeps a fee part recognisable as the bank's fee for that merchant", () => {
    expect(displayName("Fee: POS PURCHASE KWIKSPAR SAMPLE 0000", merchantNormaliser)).toBe("Fee: Kwikspar");
  });

  it("falls back to the statement text when no name is left", () => {
    expect(displayName("0000 0000", merchantNormaliser)).toBe("0000 0000");
  });
});
