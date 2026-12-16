import { describe, expect, it } from "vitest";
import { money } from "../domain/money";
import type { Statement } from "../domain/statement";
import {
  StatementImportError,
  type ImportProgress,
  type ParsedStatement,
  type StatementPage,
  type StatementRow,
} from "../domain/statement-import";
import type { Transaction } from "../domain/transaction";
import type { Categoriser } from "../ports/categoriser";
import type { Hasher } from "../ports/hasher";
import type { PdfTextExtractor, PdfTextOptions } from "../ports/pdf-text-extractor";
import type { StatementParser } from "../ports/statement-parser";
import type { StatementRepository } from "../ports/statement-repository";
import {
  checkStatementTotals,
  createStatementImporter,
  MAX_STATEMENT_BYTES,
  transactionIds,
  type ImportStatementDeps,
} from "./import-statement";

/* Everything here is invented test data. */

const NOW = new Date("2026-12-16T08:00:00.000Z");

/** Not cryptographic: a deterministic stand-in for SHA-256 with the same 64-hex shape. */
const fakeHasher: Hasher = {
  sha256Hex(input) {
    const text = typeof input === "string" ? input : Array.from(input).join(",");
    let a = 0x811c9dc5;
    let b = 0x01000193;
    for (let index = 0; index < text.length; index += 1) {
      a = Math.imul(a ^ text.charCodeAt(index), 0x01000193) >>> 0;
      b = Math.imul(b + text.charCodeAt(index), 0x5bd1e995) >>> 0;
    }
    return Promise.resolve((a.toString(16).padStart(8, "0") + b.toString(16).padStart(8, "0")).repeat(4));
  },
};

function pdfBytes(marker: string): Uint8Array {
  return new Uint8Array([...Array.from("%PDF-1.7 ", (c) => c.charCodeAt(0)), ...Array.from(marker, (c) => c.charCodeAt(0))]);
}

function row(date: string, description: string, cents: number, balanceCents: number, isFee = false): StatementRow {
  return { date, description, amount: money(cents), balance: money(balanceCents), bankCategory: null, isFee };
}

/** A tidy three-month statement: salary in, a few payments out, one with a fee. */
const THREE_MONTHS: readonly StatementRow[] = [
  row("2026-09-25", "SALARY SAMPLE EMPLOYER", 1_000_000, 1_100_000),
  row("2026-09-26", "SAMPLE GROCER", -50_000, 1_050_000),
  row("2026-10-01", "SAMPLE PAYMENT", -20_000, 1_030_000),
  row("2026-10-01", "Fee: SAMPLE PAYMENT", -600, 1_029_400, true),
  row("2026-10-25", "SALARY SAMPLE EMPLOYER", 1_000_000, 2_029_400),
  row("2026-11-02", "SAMPLE FUEL", -80_000, 1_949_400),
  row("2026-11-25", "SALARY SAMPLE EMPLOYER", 1_000_000, 2_949_400),
  row("2026-12-01", "SAMPLE MONTHLY FEE", -750, 2_948_650, true),
];

function statementOf(rows: readonly StatementRow[], overrides: Partial<ParsedStatement> = {}): ParsedStatement {
  const first = rows[0];
  const last = rows.at(-1);
  if (first === undefined || last === undefined) throw new Error("rows required");
  const total = (keep: (r: StatementRow) => boolean) => money(rows.filter(keep).reduce((t, r) => t + r.amount.cents, 0));
  return {
    bankId: "testbank",
    bankName: "Test Bank",
    accountNumber: "0000000001",
    periodStart: first.date,
    periodEnd: last.date,
    totals: {
      openingBalance: money((first.balance?.cents ?? 0) - first.amount.cents),
      closingBalance: last.balance ?? money(0),
      moneyIn: total((r) => !r.isFee && r.amount.cents > 0),
      moneyOut: total((r) => !r.isFee && r.amount.cents < 0),
      fees: total((r) => r.isFee),
    },
    rows,
    statementLineCount: rows.length,
    ...overrides,
  };
}

/** The extractor hands back one page whose only item names the statement to "parse". */
function fakeExtractor(options: { password?: string } = {}): PdfTextExtractor & { seenPasswords: (string | undefined)[] } {
  const seenPasswords: (string | undefined)[] = [];
  return {
    seenPasswords,
    extract(bytes: Uint8Array, extractOptions: PdfTextOptions = {}) {
      seenPasswords.push(extractOptions.password);
      if (options.password !== undefined) {
        if (extractOptions.password === undefined) {
          return Promise.reject(new StatementImportError("password-required", "Needs a password"));
        }
        if (extractOptions.password !== options.password) {
          return Promise.reject(new StatementImportError("password-incorrect", "Wrong password"));
        }
      }
      extractOptions.onPage?.(1, 1);
      const text = String.fromCharCode(...bytes.slice(9));
      const pages: StatementPage[] = [{ items: [{ text, x: 0, y: 0, width: 10, height: 8 }] }];
      return Promise.resolve(pages);
    },
  };
}

/** Recognises pages whose text is a key of `statements`. */
function fakeParser(statements: Record<string, ParsedStatement>): StatementParser {
  const key = (pages: readonly StatementPage[]) => pages[0]?.items[0]?.text ?? "";
  return {
    bankId: "testbank",
    canParse: (pages) => key(pages) in statements,
    parse: (pages) => {
      const parsed = statements[key(pages)];
      if (parsed === undefined) throw new StatementImportError("unreadable", "unknown");
      return parsed;
    },
  };
}

/** Groceries for "GROCER", fees for fee rows, nothing else. */
const fakeCategoriser: Categoriser = {
  categorise: (r) =>
    Promise.resolve(
      r.isFee
        ? { categoryId: "bank-fees", source: "rule" }
        : r.description.includes("GROCER")
          ? { categoryId: "groceries", source: "rule" }
          : null,
    ),
};

function memoryStore() {
  const statements = new Map<string, Statement>();
  const transactions = new Map<string, Transaction>();
  const repository: StatementRepository = {
    save: (statement) => {
      statements.set(statement.id, statement);
      return Promise.resolve();
    },
    list: () => Promise.resolve([...statements.values()]),
    findByFileSha256: (hash) => Promise.resolve([...statements.values()].find((s) => s.fileSha256 === hash) ?? null),
    findByAccountAndPeriod: (query) =>
      Promise.resolve(
        [...statements.values()].find(
          (s) =>
            s.bankId === query.bankId &&
            s.accountRef === query.accountRef &&
            s.periodStart === query.periodStart &&
            s.periodEnd === query.periodEnd,
        ) ?? null,
      ),
    remove: () => Promise.reject(new Error("Not used by the import")),
    saveImport: (statement, items) => {
      statements.set(statement.id, statement);
      for (const item of items) {
        const old = transactions.get(item.id);
        transactions.set(item.id, old?.categoryId != null
            ? { ...item, categoryId: old.categoryId, categorySource: old.categorySource, statementId: old.statementId }
            : old
              ? { ...item, statementId: old.statementId }
              : item);
      }
      return Promise.resolve();
    },
  };
  return {
    statements,
    transactions,
    repository,
    findExistingIds: (ids: readonly string[]) => Promise.resolve(new Set(ids.filter((id) => transactions.has(id)))),
  };
}

function setup(
  statements: Record<string, ParsedStatement>,
  extractorOptions: { password?: string } = {},
  findRecurring?: ImportStatementDeps["findRecurring"],
) {
  const store = memoryStore();
  const extractor = fakeExtractor(extractorOptions);
  const deps: ImportStatementDeps = {
    extractor,
    parsers: [fakeParser(statements)],
    loadCategoriser: () => Promise.resolve(fakeCategoriser),
    hasher: fakeHasher,
    statements: store.repository,
    transactions: { findExistingIds: store.findExistingIds },
    clock: { now: () => NOW },
    ...(findRecurring === undefined ? {} : { findRecurring }),
  };
  return { importer: createStatementImporter(deps), store, extractor };
}

/** A minimal AbortController (core has no DOM or Node types). */
function cancelSwitch() {
  const listeners = new Set<() => void>();
  const signal = {
    aborted: false,
    addEventListener: (_type: "abort", listener: () => void) => listeners.add(listener),
    removeEventListener: (_type: "abort", listener: () => void) => listeners.delete(listener),
  };
  return {
    signal,
    abort() {
      signal.aborted = true;
      for (const listener of listeners) listener();
    },
  };
}

async function importError(promise: Promise<unknown>): Promise<StatementImportError> {
  try {
    await promise;
  } catch (error) {
    if (error instanceof StatementImportError) return error;
    throw error;
  }
  throw new Error("Expected the import to fail");
}

describe("importing a statement", () => {
  it("saves the statement and every row, and reports the result-screen numbers", async () => {
    const { importer, store } = setup({ q3: statementOf(THREE_MONTHS) });

    const summary = await importer.importStatement({ bytes: pdfBytes("q3") });

    expect(store.transactions.size).toBe(THREE_MONTHS.length);
    expect(store.statements.size).toBe(1);
    expect(summary).toMatchObject({
      bankName: "Test Bank",
      transactionCount: 8,
      newTransactionCount: 8,
      moneyIn: money(3_000_000),
      moneyOut: money(-150_000),
      fees: money(-1_350),
      categorisedCount: 3,
    });
    expect(summary.statement).toMatchObject({
      bankId: "testbank",
      periodStart: "2026-09-25",
      periodEnd: "2026-12-01",
      importedAt: NOW.toISOString(),
      transactionCount: 8,
    });
    const saved = [...store.transactions.values()];
    expect(saved.every((t) => t.statementId === summary.statement.id)).toBe(true);
    expect(saved.find((t) => t.description === "SAMPLE PAYMENT")?.categoryId).toBeNull();
  });

  it("stores how each row was categorised: the categoriser's source, or none when it had no answer", async () => {
    const { importer, store } = setup({ q3: statementOf(THREE_MONTHS) });
    await importer.importStatement({ bytes: pdfBytes("q3") });
    const saved = [...store.transactions.values()];
    expect(saved.find((t) => t.description === "SAMPLE GROCER")).toMatchObject({ categoryId: "groceries", categorySource: "rule" });
    expect(saved.find((t) => t.description === "SAMPLE PAYMENT")).toMatchObject({ categoryId: null, categorySource: null });
  });

  it("loads the categoriser (with the user's current rules) once per import", async () => {
    const store = memoryStore();
    let loads = 0;
    const importer = createStatementImporter({
      extractor: fakeExtractor(),
      parsers: [fakeParser({ q3: statementOf(THREE_MONTHS) })],
      loadCategoriser: () => {
        loads += 1;
        return Promise.resolve({ categorise: () => Promise.resolve({ categoryId: "takeaways", source: "user" as const }) });
      },
      hasher: fakeHasher,
      statements: store.repository,
      transactions: { findExistingIds: store.findExistingIds },
      clock: { now: () => NOW },
    });
    await importer.importStatement({ bytes: pdfBytes("q3") });
    expect(loads).toBe(1);
    expect([...store.transactions.values()].every((t) => t.categorySource === "user")).toBe(true);
  });

  it("never keeps the account number itself, only a hash of it", async () => {
    const { importer, store } = setup({ q3: statementOf(THREE_MONTHS) });

    const { statement } = await importer.importStatement({ bytes: pdfBytes("q3") });

    expect(statement.accountRef).toMatch(/^[0-9a-f]{64}$/);
    expect(JSON.stringify([...store.statements.values(), ...store.transactions.values()])).not.toContain("0000000001");
  });

  it("reports the four steps in order, then saving", async () => {
    const { importer } = setup({ q3: statementOf(THREE_MONTHS) });
    const steps: ImportProgress["step"][] = [];

    await importer.importStatement({
      bytes: pdfBytes("q3"),
      onProgress: (progress) => {
        if (steps.at(-1) !== progress.step) steps.push(progress.step);
      },
    });

    expect(steps).toEqual(["reading", "finding", "categorising", "subscriptions", "saving"]);
  });

  it("checks for subscriptions over the new rows and reports how many it found", async () => {
    const found = { count: 9, monthlyTotal: { cents: 221_398 }, yearlyTotal: { cents: 2_656_776 }, wentUp: 1, possibleDuplicates: 1, newCount: 1 };
    const seen: number[] = [];
    const { importer } = setup({ q3: statementOf(THREE_MONTHS) }, {}, (incoming) => {
      seen.push(incoming.length);
      return Promise.resolve(found);
    });
    const reported: (number | null)[] = [];

    const summary = await importer.importStatement({
      bytes: pdfBytes("q3"),
      onProgress: (progress) => {
        if (progress.step === "subscriptions") reported.push(progress.found);
      },
    });

    expect(seen).toEqual([summary.transactionCount]);
    expect(reported).toEqual([null, 9]);
    expect(summary.recurring).toBe(found);
  });

  it("without a detector it finds nothing", async () => {
    const { importer } = setup({ q3: statementOf(THREE_MONTHS) });
    expect((await importer.importStatement({ bytes: pdfBytes("q3") })).recurring).toBeNull();
  });
});

describe("the same statement twice", () => {
  it("the same file again is a duplicate and adds no rows", async () => {
    const { importer, store } = setup({ q3: statementOf(THREE_MONTHS) });
    const first = await importer.importStatement({ bytes: pdfBytes("q3") });

    const error = await importError(importer.importStatement({ bytes: pdfBytes("q3") }));

    expect(error.code).toBe("duplicate");
    expect(error.existing).toEqual(first.statement);
    expect(store.transactions.size).toBe(THREE_MONTHS.length);
    expect(store.statements.size).toBe(1);
  });

  it("a different file for the same account and period is a duplicate too", async () => {
    const { importer, store } = setup({ a: statementOf(THREE_MONTHS), b: statementOf(THREE_MONTHS) });
    await importer.importStatement({ bytes: pdfBytes("a") });

    const error = await importError(importer.importStatement({ bytes: pdfBytes("b") }));

    expect(error.code).toBe("duplicate");
    expect(store.transactions.size).toBe(THREE_MONTHS.length);
  });

  it("a 1-month statement inside an imported 3-month one adds nothing", async () => {
    const october = THREE_MONTHS.filter((r) => r.date.startsWith("2026-10"));
    const { importer, store } = setup({ q3: statementOf(THREE_MONTHS), oct: statementOf(october) });
    await importer.importStatement({ bytes: pdfBytes("q3") });

    const error = await importError(importer.importStatement({ bytes: pdfBytes("oct") }));

    expect(error.code).toBe("duplicate");
    expect(error.existing).toBeNull();
    expect(store.transactions.size).toBe(THREE_MONTHS.length);
  });

  it("a 3-month statement after a 1-month one adds only the rows that were missing", async () => {
    const october = THREE_MONTHS.filter((r) => r.date.startsWith("2026-10"));
    const { importer, store } = setup({ q3: statementOf(THREE_MONTHS), oct: statementOf(october) });
    await importer.importStatement({ bytes: pdfBytes("oct") });

    const summary = await importer.importStatement({ bytes: pdfBytes("q3") });

    expect(summary.newTransactionCount).toBe(THREE_MONTHS.length - october.length);
    expect(store.transactions.size).toBe(THREE_MONTHS.length);
  });
});

describe("cancelling", () => {
  it("part-way through saves nothing", async () => {
    const { importer, store } = setup({ q3: statementOf(THREE_MONTHS) });
    const controller = cancelSwitch();

    const error = await importError(
      importer.importStatement({
        bytes: pdfBytes("q3"),
        signal: controller.signal,
        onProgress: (progress) => {
          if (progress.step === "categorising" && progress.done > 0) controller.abort();
        },
      }),
    );

    expect(error.code).toBe("cancelled");
    expect(store.transactions.size).toBe(0);
    expect(store.statements.size).toBe(0);
  });

  it("after saving starts is ignored: the statement is saved and the result returned", async () => {
    const { importer, store } = setup({ q3: statementOf(THREE_MONTHS) });
    const controller = cancelSwitch();
    const saveImport = store.repository.saveImport.bind(store.repository);
    store.repository.saveImport = (statement, items) => {
      controller.abort();
      return saveImport(statement, items);
    };

    const summary = await importer.importStatement({ bytes: pdfBytes("q3"), signal: controller.signal });

    expect(controller.signal.aborted).toBe(true);
    expect(summary.transactionCount).toBe(THREE_MONTHS.length);
    expect(store.statements.size).toBe(1);
    expect(store.transactions.size).toBe(THREE_MONTHS.length);
  });

  it("just before saving saves nothing", async () => {
    const { importer, store } = setup({ q3: statementOf(THREE_MONTHS) });
    const controller = cancelSwitch();
    const steps: ImportProgress["step"][] = [];

    const error = await importError(
      importer.importStatement({
        bytes: pdfBytes("q3"),
        signal: controller.signal,
        onProgress: (progress) => {
          steps.push(progress.step);
          if (progress.step === "subscriptions") controller.abort();
        },
      }),
    );

    expect(error.code).toBe("cancelled");
    expect(steps).not.toContain("saving");
    expect(store.statements.size).toBe(0);
    expect(store.transactions.size).toBe(0);
  });

  it("before it starts reads nothing", async () => {
    const { importer, extractor } = setup({ q3: statementOf(THREE_MONTHS) });
    const controller = cancelSwitch();
    controller.abort();

    const error = await importError(importer.importStatement({ bytes: pdfBytes("q3"), signal: controller.signal }));

    expect(error.code).toBe("cancelled");
    expect(extractor.seenPasswords).toHaveLength(0);
  });
});

describe("totals that do not add up", () => {
  it("stops the import and saves nothing", async () => {
    const parsed = statementOf(THREE_MONTHS);
    const wrong = statementOf(THREE_MONTHS, { totals: { ...parsed.totals, moneyIn: money(2_999_999) } });
    const { importer, store } = setup({ q3: wrong });

    const error = await importError(importer.importStatement({ bytes: pdfBytes("q3") }));

    expect(error.code).toBe("totals-mismatch");
    expect(store.transactions.size).toBe(0);
  });

  it.each([
    ["money out", (p: ParsedStatement) => ({ ...p.totals, moneyOut: money(p.totals.moneyOut.cents - 1) })],
    ["fees", (p: ParsedStatement) => ({ ...p.totals, fees: money(p.totals.fees.cents + 1) })],
    ["the closing balance", (p: ParsedStatement) => ({ ...p.totals, closingBalance: money(1) })],
    ["the opening balance", (p: ParsedStatement) => ({ ...p.totals, openingBalance: money(1) })],
  ])("catches a wrong %s", (_name, change) => {
    const parsed = statementOf(THREE_MONTHS);

    expect(() => {
      checkStatementTotals({ ...parsed, totals: change(parsed) });
    }).toThrow(StatementImportError);
  });

  it("catches a lost row through the running balance", () => {
    const withoutOne = THREE_MONTHS.filter((r) => r.description !== "SAMPLE FUEL");
    const parsed = statementOf(THREE_MONTHS);

    expect(() => {
      checkStatementTotals({ ...parsed, rows: withoutOne, totals: { ...parsed.totals, moneyOut: money(-70_000) } });
    }).toThrow(/do not add up/);
  });

  it("accepts a statement whose rows match every total", () => {
    expect(() => {
      checkStatementTotals(statementOf(THREE_MONTHS));
    }).not.toThrow();
  });
});

describe("password-protected PDFs", () => {
  it("asks for the password, says a wrong one did not work, and imports with the right one", async () => {
    const { importer, store, extractor } = setup({ q3: statementOf(THREE_MONTHS) }, { password: "sample-secret" });
    const bytes = pdfBytes("q3");

    expect((await importError(importer.importStatement({ bytes }))).code).toBe("password-required");
    expect((await importError(importer.importStatement({ bytes, password: "nope" }))).code).toBe("password-incorrect");
    await importer.importStatement({ bytes, password: "sample-secret" });

    expect(extractor.seenPasswords).toEqual([undefined, "nope", "sample-secret"]);
    expect(store.transactions.size).toBe(THREE_MONTHS.length);
    const everythingSaved = JSON.stringify([...store.statements.values(), ...store.transactions.values()]);
    expect(everythingSaved).not.toContain("sample-secret");
  });
});

describe("files Checkzy cannot read", () => {
  it.each([
    ["another bank's statement", pdfBytes("other-bank"), "unsupported"],
    ["a file that is not a PDF", new Uint8Array([0x50, 0x4b, 0x03, 0x04]), "unsupported"],
    ["a scanned image with no text", pdfBytes(""), "unsupported"],
  ])("%s is unsupported", async (_name, bytes, code) => {
    const { importer, store } = setup({ q3: statementOf(THREE_MONTHS) });

    const error = await importError(importer.importStatement({ bytes }));

    expect(error.code).toBe(code);
    expect(store.statements.size).toBe(0);
  });

  it("a file bigger than any statement is not read", async () => {
    const { importer, extractor } = setup({});
    const huge = new Uint8Array(MAX_STATEMENT_BYTES + 1);
    huge.set(pdfBytes("x"));

    expect((await importError(importer.importStatement({ bytes: huge }))).code).toBe("too-large");
    expect(extractor.seenPasswords).toHaveLength(0);
  });
});

describe("transaction ids", () => {
  it("are the same for the same row in any statement", async () => {
    const all = await transactionIds(fakeHasher, "acc", THREE_MONTHS);
    const october = THREE_MONTHS.filter((r) => r.date.startsWith("2026-10"));

    const again = await transactionIds(fakeHasher, "acc", october);

    expect(again).toEqual(all.slice(2, 5));
  });

  it("differ between accounts", async () => {
    const [first] = await transactionIds(fakeHasher, "acc-1", THREE_MONTHS);
    const [second] = await transactionIds(fakeHasher, "acc-2", THREE_MONTHS);

    expect(first).not.toBe(second);
  });

  it("keep identical rows apart", async () => {
    const twin = row("2026-10-01", "SAMPLE", -100, 900);

    const ids = await transactionIds(fakeHasher, "acc", [twin, twin]);

    expect(new Set(ids).size).toBe(2);
  });
});
