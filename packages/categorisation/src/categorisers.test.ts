import { DEFAULT_CATEGORY_IDS, money, type Categoriser, type StatementRow } from "@checkzy/core";
import { describe, expect, it, vi } from "vitest";
import { CAPITEC_CATEGORY_KEYWORDS } from "./capitec-categories";
import { createCategoriserChain, createRuleCategoriser } from "./categorisers";
import { normalise } from "./phrase-matcher";
import { SA_DICTIONARY } from "./sa-merchants";

function row(description: string, overrides: Partial<StatementRow> = {}): StatementRow {
  return {
    date: "2026-11-25",
    description,
    amount: money(-10_000),
    balance: null,
    bankCategory: null,
    isFee: false,
    ...overrides,
  };
}

const categoriser = createRuleCategoriser();

/** The category the built-in rules give a row, or null. */
async function categoryOf(statementRow: StatementRow): Promise<string | null> {
  return (await categoriser.categorise(statementRow))?.categoryId ?? null;
}

describe("South African merchants", () => {
  it.each([
    ["Card Purchase: Checkers Hyper Sandton (Card 1234)", "groceries"],
    ["POS Purchase PICK N PAY RIVONIA", "groceries"],
    ["Card Purchase: Woolworths Food Rosebank", "groceries"],
    ["KWIKSPAR GREENSIDE", "groceries"],
    ["Card Purchase: Uber Eats", "takeaways"],
    ["Card Purchase: Uber Trip Johannesburg", "transport-fuel"],
    ["Card Purchase: Nando's Melville", "takeaways"],
    ["Card Purchase: Engen Garage N1", "transport-fuel"],
    ["Airtime Purchase: Vodacom", "airtime-data"],
    ["Prepaid Electricity: City Power", "electricity"],
    ["Debit Order: Netflix.com", "subscriptions"],
    ["Recurring Card Purchase: Spotify P2C3", "subscriptions"],
    ["Debit Order: Discovery Health Medical Scheme", "medical-health"],
    ["Debit Order: Discovery Insure", "insurance"],
    ["Debit Order: Virgin Active", "subscriptions"],
    ["Card Purchase: Dis-Chem Pharmacies", "medical-health"],
    ["Card Purchase: Takealot.com", "shopping"],
    ["Card Purchase: Ster-Kinekor Rosebank", "entertainment"],
    ["Immediate Payment: J Smith", "transfers"],
    ["Live Better Round-up Transfer", "savings"],
    ["Payment Received from Account No 0000000000 Ref: Employer Salary", "income"],
    ["Interest Received", "income"],
    ["Cash Withdrawal: ATM Sandton", "other"],
    ["School Fees: Sample Primary", "other"],
  ])("%s is %s", async (description, expected) => {
    expect(await categoryOf(row(description))).toBe(expected);
  });

  it.each([
    ["POS Purchase Checkershyper Edenv (400000*4321 08 Jul)", "groceries"],
    ["Fuel Purchase Sample Motors (400000*4321 09 Jul)", "transport-fuel"],
    ["FNB App Prepaid Airtime 0000000000", "airtime-data"],
    ["Electricity Prepaid Electricity 00000000000", "electricity"],
    ["DebiCheck Sample Home Loan 4000000001", "rent-home"],
    ["FNB App Payment To Sample Friend (SAMPLEREF01)", "transfers"],
    ["Internet Pmt To Sample Friend", "transfers"],
    ["Send Money App Dr Send 0000000000", "transfers"],
    ["Magtape Credit Sample Employer Salary", "income"],
    ["ATM Cash 00000000 (400000*4321)", "other"],
  ])("FNB's %s is %s", async (description, expected) => {
    expect(await categoryOf(row(description))).toBe(expected);
  });

  it("matches whole words only", async () => {
    // "coffee" holds "fee"; "Spartan" holds "spar".
    expect(await categoryOf(row("Card Purchase: Spartan Tools"))).toBeNull();
    expect(await categoryOf(row("Bean There Coffee"))).toBe("takeaways");
  });
});

describe("fees", () => {
  it("a fee line is a bank fee whatever its description says", async () => {
    expect(await categoryOf(row("Fee: Card Purchase: Checkers", { isFee: true, amount: money(-600) }))).toBe(
      "bank-fees",
    );
  });

  it.each(["SMS Notification Fee: 1 notification(s)", "Monthly Account Admin Fee"])("%s is a bank fee", async (text) => {
    expect(await categoryOf(row(text))).toBe("bank-fees");
  });
});

describe("Capitec's own category, when the dictionary does not know the merchant", () => {
  it.each([
    ["Groceries", "groceries"],
    ["Takeaways", "takeaways"],
    ["Digital Subscriptions", "subscriptions"],
    ["Cellphone", "airtime-data"],
    ["Fuel", "transport-fuel"],
    ["Transfer", "transfers"],
    ["Digital Payments", "transfers"],
    ["Cash Withdrawal", "other"],
    ["Salary", "income"],
    ["Clothing & Shoes", "shopping"],
    ["Savings & Investments", "savings"],
    ["Home Loan", "rent-home"],
    ["Betting/Lottery", "entertainment"],
  ])("%s is %s", async (bankCategory, expected) => {
    expect(await categoryOf(row("Card Purchase: Zq Trading 0042", { bankCategory }))).toBe(expected);
  });

  it("interest going out is a bank charge, coming in is income", async () => {
    const unknown = "Zq 0042";
    expect(await categoryOf(row(unknown, { bankCategory: "Interest", amount: money(-500) }))).toBe("bank-fees");
    expect(await categoryOf(row(unknown, { bankCategory: "Interest", amount: money(500) }))).toBe("income");
  });

  it.each(["Other", "Uncategorised", null])("%s leaves the row needing a category", async (bankCategory) => {
    expect(await categoryOf(row("Card Purchase: Zq Trading 0042", { bankCategory }))).toBeNull();
  });

  it("the merchant dictionary wins over the bank's label", async () => {
    expect(await categoryOf(row("Card Purchase: Checkers", { bankCategory: "Other Income" }))).toBe("groceries");
  });
});

describe("the chain", () => {
  it("asks each link in order and stops at the first answer", async () => {
    const groceries = { categoryId: "groceries", source: "rule" } as const;
    const second = { categorise: vi.fn(() => Promise.resolve(groceries)) } satisfies Categoriser;
    const third = { categorise: vi.fn(() => Promise.resolve({ categoryId: "other", source: "rule" as const })) } satisfies Categoriser;
    const chain = createCategoriserChain([{ categorise: () => Promise.resolve(null) }, second, third]);

    expect(await chain.categorise(row("x"))).toEqual(groceries);
    expect(third.categorise).not.toHaveBeenCalled();
  });

  it("returns null when no link knows", async () => {
    expect(await createCategoriserChain([]).categorise(row("x"))).toBeNull();
  });
});

describe("the rules only use the 16 seeded categories", () => {
  it.each([
    ["the merchant dictionary", SA_DICTIONARY],
    ["Capitec's categories", CAPITEC_CATEGORY_KEYWORDS],
  ])("%s", (_name, dictionary) => {
    expect(Object.keys(dictionary).sort()).toEqual([...DEFAULT_CATEGORY_IDS].sort());
  });

  it("no phrase is listed under two categories", () => {
    const seen = new Map<string, string>();
    const clashes: string[] = [];
    for (const [categoryId, phrases] of Object.entries(SA_DICTIONARY)) {
      for (const phrase of phrases.map(normalise)) {
        const other = seen.get(phrase);
        if (other !== undefined && other !== categoryId) clashes.push(`${phrase}: ${other} / ${categoryId}`);
        seen.set(phrase, categoryId);
      }
    }
    expect(clashes).toEqual([]);
  });
});
