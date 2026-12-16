import { checkStatementTotals, money, StatementImportError, type ParsedStatement, type StatementPage } from "@checkzy/core";
import { beforeAll, describe, expect, it } from "vitest";
import { extractPages } from "../pdf/extract-pages";
import { FIXTURE_PASSWORD, FIXTURES, openPdfInNode, readFixture } from "../testing";
import { CapitecPdfParser } from "./capitec-parser";

/* The fixtures are synthetic (scripts/generate-fixtures.ts): invented people, merchants and amounts. */

const parser = new CapitecPdfParser();

async function pagesOf(name: string, password?: string): Promise<StatementPage[]> {
  return extractPages(openPdfInNode, readFixture(name), password === undefined ? {} : { password });
}

describe("a 3-month Capitec statement", () => {
  let pages: StatementPage[];
  let parsed: ParsedStatement;
  beforeAll(async () => {
    pages = await pagesOf(FIXTURES.threeMonth);
    parsed = parser.parse(pages);
  });

  it("is recognised as Capitec", () => {
    expect(parser.canParse(pages)).toBe(true);
  });

  it("reads the account and the statement period", () => {
    expect(parsed).toMatchObject({
      bankId: "capitec",
      bankName: "Capitec",
      accountNumber: "1000200030",
      periodStart: "2026-09-01",
      periodEnd: "2026-11-30",
    });
  });

  it("reads rows that add up to the statement's own totals and running balances", () => {
    expect(() => {
      checkStatementTotals(parsed);
    }).not.toThrow();
    expect(parsed.totals.openingBalance).toEqual(money(1_234_567));
  });

  it("reads every row of the table across pages, oldest first, inside the period", () => {
    const dates = parsed.rows.map((row) => row.date);
    expect(dates).toEqual([...dates].sort());
    expect(dates[0]).toBe("2026-09-01");
    expect(dates.at(-1)).toBe("2026-11-30");
    // The generator writes 90 bank rows for this account and period.
    expect(parsed.statementLineCount).toBe(90);
  });

  it("joins a description that wraps onto a second line", () => {
    const salaries = parsed.rows.filter((row) => row.bankCategory === "Salary");
    expect(salaries).toHaveLength(3);
    expect(salaries[0]).toMatchObject({
      description: "Payment Received from Account No 0000000000 Ref: Sample Employer Salary",
      amount: money(1_845_000),
      isFee: false,
    });
  });

  it("joins a category that wraps onto a second line", () => {
    expect(parsed.rows.find((row) => row.description.includes("Sampleflix"))?.bankCategory).toBe("Digital Subscriptions");
  });

  it("splits a row with a fee into the payment and a bank-fee row with the right balances", () => {
    const index = parsed.rows.findIndex((row) => row.description.startsWith("Cash Withdrawal"));
    const [payment, fee] = parsed.rows.slice(index, index + 2);
    expect(payment).toMatchObject({ amount: money(-50_000), isFee: false, bankCategory: "Cash Withdrawal" });
    expect(fee).toMatchObject({
      description: "Fee: Cash Withdrawal: Sample ATM (Card 4321)",
      amount: money(-1_000),
      isFee: true,
      bankCategory: "Fees",
    });
    expect((payment?.balance?.cents ?? 0) + (fee?.amount.cents ?? 0)).toBe(fee?.balance?.cents);
  });

  it("keeps a fee-only row as one bank-fee row", () => {
    expect(parsed.rows.find((row) => row.description.startsWith("SMS Notification Fee"))).toMatchObject({
      amount: money(-35),
      isFee: true,
      bankCategory: "Fees",
    });
  });

  it("leaves out the VAT marker and the lists that are not posted transactions", () => {
    expect(parsed.rows.some((row) => row.description.includes("*") || row.bankCategory?.includes("*"))).toBe(false);
    // Scheduled debit orders are listed without "Debit Order:"; pending card buys without "Card Purchase:".
    expect(parsed.rows.some((row) => /^Sample (Life|Home)/.test(row.description))).toBe(false);
    expect(parsed.rows.some((row) => row.amount.cents === -12_345)).toBe(false);
  });
});

describe("a 1-month statement inside the 3-month one", () => {
  it("reads exactly the same rows as the 3-month statement has for that month", async () => {
    const quarter = parser.parse(await pagesOf(FIXTURES.threeMonth));
    const october = parser.parse(await pagesOf(FIXTURES.octoberOverlap));

    expect(october.rows).toEqual(quarter.rows.filter((row) => row.date.startsWith("2026-10")));
    expect(october.accountNumber).toBe(quarter.accountNumber);
    expect(() => {
      checkStatementTotals(october);
    }).not.toThrow();
  });
});

describe("a 2-year statement (many pages)", () => {
  it("reads every row and still adds up", async () => {
    const parsed = parser.parse(await pagesOf(FIXTURES.twoYears));

    expect(parsed.periodStart).toBe("2024-12-01");
    expect(parsed.rows.length).toBeGreaterThan(700);
    expect(() => {
      checkStatementTotals(parsed);
    }).not.toThrow();
  });
});

describe("statements this parser must not read", () => {
  it("another bank's statement is not Capitec", async () => {
    expect(parser.canParse(await pagesOf(FIXTURES.otherBank))).toBe(false);
  });

  it("a scanned image has no text to read", async () => {
    const pages = await pagesOf(FIXTURES.scanned);

    expect(pages.flatMap((page) => page.items)).toEqual([]);
    expect(parser.canParse(pages)).toBe(false);
  });

  it("a Capitec page without its summary is unreadable, not half-read", async () => {
    const pages = await pagesOf(FIXTURES.threeMonth);
    const withoutSummary = pages.slice(1);

    expect(() => parser.parse(withoutSummary)).toThrow(StatementImportError);
  });
});

describe("totals that do not match", () => {
  it("are read as printed, so the import can refuse them", async () => {
    const parsed = parser.parse(await pagesOf(FIXTURES.totalsMismatch));

    expect(() => {
      checkStatementTotals(parsed);
    }).toThrow(/do not add up/);
  });
});

describe("a password-protected statement", () => {
  it("needs the password, rejects a wrong one, and reads with the right one", async () => {
    await expect(pagesOf(FIXTURES.password)).rejects.toMatchObject({ code: "password-required" });
    await expect(pagesOf(FIXTURES.password, "wrong")).rejects.toMatchObject({ code: "password-incorrect" });

    const parsed = parser.parse(await pagesOf(FIXTURES.password, FIXTURE_PASSWORD));

    expect(parsed.accountNumber).toBe("1000200056");
    expect(() => {
      checkStatementTotals(parsed);
    }).not.toThrow();
  });
});
