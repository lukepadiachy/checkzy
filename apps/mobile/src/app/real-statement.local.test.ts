// @vitest-environment node
// LOCAL ONLY: checks a real statement on this machine, from any supported bank; skipped when absent (CI). Prints booleans only.
import { createRuleCategoriser, merchantNormaliser } from "@checkzy/categorisation";
import { createStatementImporter, type ParsedStatement, type StatementPage } from "@checkzy/core";
import { createTestStore } from "@checkzy/db/testing";
import { CAPITEC_BANK_ID, createStatementParsers, extractPages } from "@checkzy/statement-parsers";
import { openPdfInNode } from "@checkzy/statement-parsers/testing";
import { existsSync, readFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { beforeAll, describe, expect, it } from "vitest";
import { webCryptoHasher } from "./adapters/web-crypto-hasher";

const STATEMENT = process.env["CHECKZY_REAL_STATEMENT"] ?? join(homedir(), "checkzy-test-statements", "capitec-statement-1.pdf");
const TARGET_RATE = 0.9;

const sumOf = (parsed: ParsedStatement, keep: (row: ParsedStatement["rows"][number]) => boolean) =>
  parsed.rows.filter(keep).reduce((total, row) => total + row.amount.cents, 0);

// Capitec only: independent count of dated lines under each "Transaction History" header, without the parser.
function countTableRows(pages: readonly StatementPage[]): number {
  let count = 0;
  for (const page of pages) {
    const lines = new Map<number, string[]>();
    for (const item of [...page.items].sort((a, b) => a.y - b.y || a.x - b.x)) {
      const key = [...lines.keys()].find((y) => Math.abs(y - item.y) <= 2) ?? item.y;
      lines.set(key, [...(lines.get(key) ?? []), item.text]);
    }
    let inTable = false;
    for (const texts of lines.values()) {
      if (texts.join("|").startsWith("Date|Description|Category|Money In|Money Out|Fee")) inTable = true;
      else if (texts.some((text) => /includes vat/i.test(text))) inTable = false;
      else if (inTable && /^\d{2}\/\d{2}\/\d{4}$/.test(texts[0] ?? "")) count += 1;
    }
  }
  return count;
}

describe.skipIf(!existsSync(STATEMENT))("the real statement (local only, booleans only)", () => {
  let pages: StatementPage[];
  let parsed: ParsedStatement;

  beforeAll(async () => {
    pages = await extractPages(openPdfInNode, new Uint8Array(readFileSync(STATEMENT)));
    const parser = createStatementParsers().find((candidate) => candidate.canParse(pages));
    if (parser === undefined) throw new Error("No parser recognises this statement");
    parsed = parser.parse(pages);
  });

  it("transaction count equals the dated rows in the statement's Transaction History", ({ skip }) => {
    skip(parsed.bankId !== CAPITEC_BANK_ID);
    const matches = parsed.statementLineCount === countTableRows(pages);
    expect(matches).toBe(true);
  });

  it("money in equals the statement's Money In total", () => {
    const matches = sumOf(parsed, (row) => !row.isFee && row.amount.cents > 0) === parsed.totals.moneyIn.cents;
    expect(matches).toBe(true);
  });

  it("money out equals the statement's Money Out total (less its fees)", () => {
    const matches = sumOf(parsed, (row) => !row.isFee && row.amount.cents < 0) === parsed.totals.moneyOut.cents;
    expect(matches).toBe(true);
  });

  it("fees equal the sum of the fee lines and the statement's Total Fees", () => {
    const matches = sumOf(parsed, (row) => row.isFee) === parsed.totals.fees.cents;
    expect(matches).toBe(true);
  });

  it("closing balance reconciles from the opening balance, row by row", () => {
    let balance = parsed.totals.openingBalance.cents;
    let everyRowMatches = true;
    for (const row of parsed.rows) {
      balance += row.amount.cents;
      if (row.balance !== null && row.balance.cents !== balance) everyRowMatches = false;
    }
    const matches = everyRowMatches && balance === parsed.totals.closingBalance.cents;
    expect(matches).toBe(true);
  });

  it("at least 90% of transactions are categorised", async () => {
    const categoriser = createRuleCategoriser();
    // Bank lines only: the fee part split off a payment is always a fee, so it would flatter the rate.
    const lines = parsed.rows.filter((row) => !(row.isFee && row.description.startsWith("Fee: ")));
    const results = await Promise.all(lines.map((row) => categoriser.categorise(row)));
    const rate = results.filter((categorisation) => categorisation !== null).length / lines.length;
    if (process.env["CHECKZY_PRINT_RATE"] === "1") console.log(`categorised: ${Math.floor(rate * 100)}%`);
    expect(rate >= TARGET_RATE).toBe(true);
  });

  it("imports end to end (checks pass, everything saved once, nothing on a second try)", async () => {
    const store = createTestStore({ merchants: merchantNormaliser });
    const importer = createStatementImporter({
      extractor: { extract: (bytes, options) => extractPages(openPdfInNode, bytes, options) },
      parsers: createStatementParsers(),
      loadCategoriser: () => Promise.resolve(createRuleCategoriser()),
      hasher: webCryptoHasher,
      statements: store.statements,
      transactions: store.transactions,
      clock: { now: () => new Date() },
    });
    const bytes = () => new Uint8Array(readFileSync(STATEMENT));

    const summary = await importer.importStatement({ bytes: bytes() });
    const savedAll = (await store.transactions.count()) === summary.transactionCount && summary.transactionCount === parsed.rows.length;
    const second = await importer.importStatement({ bytes: bytes() }).then(
      () => "imported",
      (error: unknown) => (error as { code?: string }).code,
    );
    const noDuplicates = second === "duplicate" && (await store.transactions.count()) === summary.transactionCount;

    expect(savedAll).toBe(true);
    expect(noDuplicates).toBe(true);
  });
});
