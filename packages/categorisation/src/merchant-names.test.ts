import { describe, expect, it } from "vitest";
import { merchantName } from "./merchant-names";

/* Synthetic descriptions in Capitec's and FNB's formats; no real statement text. */

describe("merchantName", () => {
  it.each([
    ["Card Purchase: Checkers Hyper Rosebank (Card 1234)", "Checkers"],
    ["Card Purchase: Uber Eats (Card 4321)", "Uber Eats"],
    ["Card Purchase: Uber Trip Help.Uber.Com (Card 4321)", "Uber"],
    ["Recurring Card Purchase: Netflix.Com (Card 4321)", "Netflix"],
    ["Card Purchase: Engen Sandton 0045 (Card 1234)", "Engen"],
    ["Card Purchase: Pick n Pay Fourways Mall (Card 1234)", "Pick n Pay"],
    ["Card Purchase: Kwikspar Menlyn (Card 1234)", "Kwikspar"],
    ["Card Purchase: Woolworths Food (Card 1234)", "Woolworths"],
    ["Card Purchase: Dis-Chem Midrand (Card 1234)", "Dis-Chem"],
  ])("a known brand: %s is %s", (description, name) => {
    expect(merchantName(description)).toBe(name);
  });

  it.each([
    ["Card Purchase: Sample Grocer Rosebank (Card 4321)", "Sample Grocer"],
    ["Card Purchase: Sample Bakery Sandton Mall (Card 4321)", "Sample Bakery"],
    ["Debit Order: Sample Life Cover", "Sample Life Cover"],
    ["Immediate Payment: Sample Friend (SAMPLEREF01)", "Sample Friend"],
    ["Prepaid Electricity: Sample Municipality", "Sample Municipality"],
    ["POS PURCHASE SAMPLE GROCER 0000*0000", "Sample Grocer"],
    ["DEBIT ORDER SAMPLE INSURANCE 0000000", "Sample Insurance"],
    ["Sample Corner Cafe", "Sample Corner Cafe"],
  ])("an unknown merchant: %s is %s", (description, name) => {
    expect(merchantName(description)).toBe(name);
  });

  it.each([
    ["POS Purchase Checkershyper Edenv (400000*4321 08 Jul)", "Checkers"],
    ["POS Purchase Sample Grocer Rosebank (400000*4321 02 Nov)", "Sample Grocer"],
    ["Fuel Purchase Engen Sandton (400000*4321 09 Jul)", "Engen"],
    ["FNB App Payment To Sample Friend (SAMPLEREF01)", "Sample Friend"],
    ["Internet Trf From Sample Savings", "Sample Savings"],
    ["DebiCheck Sample Home Loans 4000000001", "Sample Home Loans"],
    ["Internal Debit Order Sample Life Cover", "Sample Life Cover"],
    ["Magtape Credit Sample Employer Salary", "Sample Employer Salary"],
  ])("an FNB description: %s is %s", (description, name) => {
    expect(merchantName(description)).toBe(name);
  });

  it("keeps the first word even when it looks like a place", () => {
    expect(merchantName("Card Purchase: Sandton Sample Store (Card 1234)")).toBe("Sandton Sample");
  });

  it("is empty when only noise is left", () => {
    expect(merchantName("Card Purchase: (Card 1234)")).toBe("");
    expect(merchantName("   ")).toBe("");
  });

  it("names the same merchant the same way across branches", () => {
    expect(merchantName("Card Purchase: Checkers Sixty60 (Card 1234)")).toBe(
      merchantName("Card Purchase: Checkers Eastgate 0012 (Card 1234)"),
    );
  });
});
