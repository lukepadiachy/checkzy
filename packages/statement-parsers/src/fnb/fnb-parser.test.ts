import { checkStatementTotals, money, StatementImportError, type ParsedStatement, type StatementPage } from "@checkzy/core";
import { beforeAll, describe, expect, it } from "vitest";
import { createStatementParsers } from "../index";
import { extractPages } from "../pdf/extract-pages";
import { FIXTURES, openPdfInNode, readFixture } from "../testing";
import { FnbPdfParser } from "./fnb-parser";

/* The fixture is synthetic (scripts/generate-fixtures.ts): invented people, merchants and amounts. */

const parser = new FnbPdfParser();
const pagesOf = (name: string) => extractPages(openPdfInNode, readFixture(name));

/** The same statement with some text runs changed, or removed when `change` returns null. */
function edited(pages: readonly StatementPage[], change: (text: string) => string | null): StatementPage[] {
  return pages.map((page) => ({
    items: page.items.flatMap((item) => {
      const text = change(item.text);
      return text === null ? [] : [{ ...item, text }];
    }),
  }));
}

describe("a 1-month FNB statement", () => {
  let pages: StatementPage[];
  let parsed: ParsedStatement;
  beforeAll(async () => {
    pages = await pagesOf(FIXTURES.fnb);
    parsed = parser.parse(pages);
  });
  const row = (text: string) => parsed.rows.find((candidate) => candidate.description.includes(text));

  it("reads the account and the statement period", () => {
    expect(parsed).toMatchObject({
      bankId: "fnb",
      bankName: "FNB",
      accountNumber: "62000000000",
      periodStart: "2026-11-01",
      periodEnd: "2026-11-30",
    });
  });

  it("reads rows on both pages that add up to the printed totals and running balances, overdrawn days included", () => {
    expect(() => {
      checkStatementTotals(parsed);
    }).not.toThrow();
    expect(parsed.totals).toEqual({
      openingBalance: money(1_250_000),
      closingBalance: money(1_100_432),
      moneyIn: money(1_845_000),
      moneyOut: money(-1_980_928),
      fees: money(-13_640),
    });
    expect(row("Sample Landlord")?.balance).toEqual(money(-577_376));
    expect(parsed.rows.at(-1)?.date).toBe("2026-11-30");
  });

  it("puts the reference column in brackets after the description", () => {
    expect(row("Sunny Fuel Stop")).toMatchObject({
      date: "2026-11-02",
      description: "POS Purchase Sunny Fuel Stop (400000*4321 01 Nov)",
      amount: money(-43_616),
      isFee: false,
    });
  });

  it("reads '#' rows, and rows whose name is only a picture, as bank fees", () => {
    expect(parsed.rows.filter((candidate) => candidate.isFee).map(({ description, amount }) => [description, amount.cents])).toEqual([
      ["#Monthly Account Fee", -11_000],
      ["FNB bank charge", -2_640],
    ]);
  });

  it("reads a fee that lost only its first word to a picture", () => {
    const withWord = parser.parse(
      pages.map((page) => ({
        items: page.items.map((item) => (item.text === "#Monthly Account Fee" ? { ...item, text: "Account Fee", x: item.x + 27 } : item)),
      })),
    );
    expect(withWord.rows.find((candidate) => candidate.amount.cents === -11_000)).toMatchObject({
      description: "FNB bank charge Account Fee",
      isFee: true,
    });
  });

  it("leaves out failed payments (0.00) and charges that are only accrued", () => {
    expect(row("Schd Trxn")).toBeUndefined();
    expect(row("ATM Cash")?.amount).toEqual(money(-50_000));
  });

  it("reads a date and description that share one run, and a 'Cr' glued to its amount", () => {
    const joined = pages.map((page) => ({
      items: page.items.flatMap((item) => {
        const sameLine = page.items.filter((other) => other.y === item.y);
        if (/^\d{2} Nov$/.test(item.text)) {
          const description = sameLine.find((other) => other.x === 38);
          return [description === undefined ? item : { ...item, text: `${item.text} ${description.text}` }];
        }
        if (item.x === 38 || item.text === "Cr") return [];
        const marker = sameLine.find((other) => other.text === "Cr" && Math.abs(other.x - item.x - item.width - 1) < 0.5);
        return [marker === undefined ? item : { ...item, text: `${item.text}Cr` }];
      }),
    }));
    expect(parser.parse(joined)).toEqual(parsed);
  });

  it("refuses a misread fee, a missing row or a missing total instead of saving it", () => {
    const check = (change: (text: string) => string | null) => () => {
      checkStatementTotals(parser.parse(edited(pages, change)));
    };
    expect(check((text) => (text.startsWith("DebiCheck") ? null : text))).toThrow(/do not add up/);
    expect(check((text) => (text === "09 Nov" ? null : text))).toThrow(/do not add up/);
    expect(check((text) => (text === "Opening Balance" ? null : text))).toThrow(StatementImportError);
    expect(check((text) => (text.startsWith("Statement Period") ? null : text))).toThrow(StatementImportError);
    expect(check((text) => (text === "09 Nov" ? "09 Dec" : text))).toThrow(/outside the statement period/);
  });
});

describe("which parser reads a statement", () => {
  it.each([
    [FIXTURES.fnb, ["fnb"]],
    [FIXTURES.threeMonth, ["capitec"]],
    [FIXTURES.otherBank, []],
    [FIXTURES.scanned, []],
  ])("%s: %j", async (name, banks) => {
    const pages = await pagesOf(name);
    expect(createStatementParsers().filter((candidate) => candidate.canParse(pages)).map(({ bankId }) => bankId)).toEqual(banks);
  });
});
