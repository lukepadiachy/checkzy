// Writes the SYNTHETIC fixtures (invented data, Capitec's and FNB's layouts): pnpm --filter @checkzy/statement-parsers fixtures
import { PDFDocument, StandardFonts, type PDFFont, type PDFPage } from "@cantoo/pdf-lib";
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { deflateSync } from "node:zlib";

const OUT = join(dirname(fileURLToPath(import.meta.url)), "..", "fixtures");
const PAGE_WIDTH = 612;
const PAGE_HEIGHT = 792;

/** The PDF password of capitec-password.fake.pdf (synthetic; the tests use the same value). */
const FIXTURE_PASSWORD = "Sample-1234";

type Row = {
  readonly date: string; // yyyy-mm-dd
  readonly description: readonly string[]; // wrapped lines
  readonly category: readonly string[];
  readonly moneyIn?: number; // cents
  readonly moneyOut?: number; // cents, negative
  readonly fee?: number; // cents, negative
  readonly vat?: boolean;
};

type Account = { readonly number: string; readonly holder: string; readonly seed: number; readonly opening: number };

/* ---------- invented transactions ---------- */

function prng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (Math.imul(state ^ (state >>> 15), 0x2c1b3c6d) + 0x9e3779b9) >>> 0;
    return state / 0x1_0000_0000;
  };
}

function pick<T>(random: () => number, items: readonly T[]): T {
  const item = items[Math.floor(random() * items.length)];
  if (item === undefined) throw new Error("empty list");
  return item;
}

function cents(random: () => number, min: number, max: number): number {
  return Math.round((min + random() * (max - min)) * 100);
}

const iso = (year: number, month: number, day: number) =>
  `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;

const CARD_SHOPS = [
  { name: "Sample Grocer Rosebank", category: "Groceries", min: 80, max: 950 },
  { name: "Sunny Fuel Stop", category: "Fuel", min: 300, max: 900 },
  { name: "Sample Burger Grill", category: "Takeaways", min: 60, max: 260 },
  { name: "Sample Pharmacy Mall", category: "Pharmacy", min: 45, max: 400 },
  { name: "Sample Outfitters", category: "Clothing", min: 150, max: 1200 },
  { name: "Zq Trading 0042", category: "Other", min: 20, max: 180 },
] as const;

/** About a month of activity per calendar month, between two dates (inclusive). */
function generateRows(account: Account, from: string, to: string): Row[] {
  const random = prng(account.seed);
  const rows: Row[] = [];
  const start = new Date(`${from}T00:00:00Z`);
  const end = new Date(`${to}T00:00:00Z`);
  for (let day = start; day <= end; day = new Date(day.getTime() + 86_400_000)) {
    const [y, m, d] = [day.getUTCFullYear(), day.getUTCMonth() + 1, day.getUTCDate()];
    const date = iso(y, m, d);
    if (d === 1) {
      rows.push({ date, description: ["Debit Order: Sample Life Cover"], category: ["Insurance"], moneyOut: -45_000 });
      rows.push({ date, description: ["Debit Order: Sample Home Loans"], category: ["Home Loan"], moneyOut: -650_000 });
      rows.push({ date, description: ["Monthly Account Admin Fee"], category: ["Fees"], fee: -750, vat: true });
    }
    if (d === 3) {
      rows.push({ date, description: ["Recurring Card Purchase: Sampleflix (Card 4321)"], category: ["Digital", "Subscriptions"], moneyOut: -19_900 });
    }
    if (d === 5) {
      rows.push({ date, description: ["Prepaid Electricity: Sample Municipality"], category: ["Electricity"], moneyOut: -50_000, fee: -200 });
      rows.push({ date, description: ["Airtime Purchase: Sample Mobile"], category: ["Cellphone"], moneyOut: -9_900 });
    }
    if (d % 3 === 0) {
      const shop = pick(random, CARD_SHOPS);
      rows.push({
        date,
        description: [`Card Purchase: ${shop.name} (Card 4321)`],
        category: [shop.category],
        moneyOut: -cents(random, shop.min, shop.max),
      });
    }
    if (d % 7 === 2) {
      rows.push({
        date,
        description: ["Immediate Payment: Sample Friend (SAMPLEREF01)"],
        category: ["Transfer"],
        moneyOut: -cents(random, 100, 600),
        fee: -600,
        vat: true,
      });
      rows.push({ date, description: ["SMS Notification Fee: 1 notification(s)"], category: ["Fees"], fee: -35 });
    }
    if (d === 14) {
      rows.push({ date, description: ["Cash Withdrawal: Sample ATM (Card 4321)"], category: ["Cash Withdrawal"], moneyOut: -50_000, fee: -1_000 });
    }
    if (d === 25) {
      rows.push({
        date,
        description: ["Payment Received from Account No 0000000000 Ref:", "Sample Employer Salary"],
        category: ["Salary"],
        moneyIn: 1_845_000,
      });
    }
    if (d === 28) {
      rows.push({ date, description: ["Live Better Round-up Transfer"], category: ["Savings", "Investments"], moneyOut: -cents(random, 20, 90) });
      rows.push({ date, description: ["Interest Received"], category: ["Interest"], moneyIn: cents(random, 1, 9) });
    }
  }
  return rows;
}

/* ---------- money and dates as Capitec prints them ---------- */

function rand(value: number, { prefix = false } = {}): string {
  const sign = value < 0 ? "-" : "";
  const abs = Math.abs(value);
  const whole = Math.floor(abs / 100)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, " ");
  return `${sign}${prefix ? "R" : ""}${whole}.${String(abs % 100).padStart(2, "0")}`;
}

const dmy = (isoDate: string) => isoDate.split("-").reverse().join("/");

/* ---------- drawing ---------- */

type Fonts = { readonly regular: PDFFont; readonly bold: PDFFont };

class Writer {
  page!: PDFPage;
  readonly pages: PDFPage[] = [];
  readonly document: PDFDocument;
  readonly fonts: Fonts;

  constructor(document: PDFDocument, fonts: Fonts) {
    this.document = document;
    this.fonts = fonts;
  }

  newPage(): void {
    this.page = this.document.addPage([PAGE_WIDTH, PAGE_HEIGHT]);
    this.pages.push(this.page);
  }

  text(value: string, x: number, top: number, { size = 8, bold = false } = {}): void {
    this.page.drawText(value, { x, y: PAGE_HEIGHT - top, size, font: bold ? this.fonts.bold : this.fonts.regular });
  }

  /** Right-aligned, like every amount on the statement. */
  right(value: string, rightEdge: number, top: number, { size = 8, bold = false } = {}): void {
    const font = bold ? this.fonts.bold : this.fonts.regular;
    this.text(value, rightEdge - font.widthOfTextAtSize(value, size), top, { size, bold });
  }
}

const COLUMNS = { date: 32, description: 79, category: 281, moneyIn: 387, moneyOut: 442, fee: 482, balance: 527 };
const ROW_STEP = 11.3;
const TABLE_BOTTOM = 708;

function header(w: Writer, top: number): void {
  w.text("Date", 33, top);
  w.text("Description", 80, top);
  w.text("Category", 281, top);
  w.right("Money In", 388, top);
  w.right("Money Out", 443, top);
  w.right("Fee*", 483, top);
  w.right("Balance", 528, top);
}

function vatNote(w: Writer, top: number): void {
  w.right("* Includes VAT at 15%", 527, top);
}

function footers(w: Writer): void {
  w.pages.forEach((page, index) => {
    w.page = page;
    w.text("Client Care Centre 0800 000 000  |  sample@example.invalid", 276, 751, { size: 6 });
    w.text(
      "Capitec Bank is an authorised financial services provider (FSP00000) and registered credit provider (NCRCP00). Sample fixture only.",
      120,
      764,
      { size: 6 },
    );
    w.text(`Page ${index + 1} of ${w.pages.length}`, 498, 778, { size: 6 });
  });
}

type Summary = { opening: number; closing: number; moneyIn: number; moneyOut: number; fees: number };

function summarise(rows: readonly Row[], opening: number): Summary {
  const sum = (pickAmount: (row: Row) => number | undefined) => rows.reduce((t, row) => t + (pickAmount(row) ?? 0), 0);
  const moneyIn = sum((r) => r.moneyIn);
  const fees = sum((r) => r.fee);
  // Capitec's money-out summary includes the fees.
  const moneyOut = sum((r) => r.moneyOut) + fees;
  return { opening, closing: opening + moneyIn + moneyOut, moneyIn, moneyOut, fees };
}

function byCategory(rows: readonly Row[], amount: (row: Row) => number | undefined): [string, number][] {
  const totals = new Map<string, number>();
  for (const row of rows) {
    const value = amount(row);
    if (value === undefined || value === 0) continue;
    const label = row.category.join(" ");
    totals.set(label, (totals.get(label) ?? 0) + value);
  }
  return [...totals.entries()].sort((a, b) => Math.abs(b[1]) - Math.abs(a[1]));
}

function summaryPage(w: Writer, account: Account, from: string, to: string, rows: readonly Row[], summary: Summary): void {
  w.newPage();
  w.text("Main Account Statement", 32, 47, { size: 16, bold: true });
  [account.holder, "1 Sample Street", "Sampleville", "Sampletown", "0000"].forEach((line, index) => {
    w.text(line, 32, 92 + index * 11.4);
    w.right(["Capitec Bank Limited", "1 Sample Road", "Sample Park", "Sampletown", "0000"][index] ?? "", 527, 92 + index * 11.4);
  });
  w.right("Tax Invoice", 528, 186);
  w.text("Account", 38, 197, { size: 9, bold: true });
  w.text(account.number, 320, 197, { size: 9 });
  w.right("VAT Registration Number 4000000000", 529, 197);
  w.text("Statement Information", 32, 222);
  const info: [string, string, string, number][] = [
    ["From Date:", dmy(from), "Opening Balance:", summary.opening],
    ["To Date:", dmy(to), "Closing Balance:", summary.closing],
    ["Print Date:", `${dmy(to)} 09:00`, "Available Balance:", summary.closing],
  ];
  info.forEach(([label, date, balanceLabel, balance], index) => {
    const top = 233 + index * 11;
    w.text(label, 32, top);
    w.right(date, 196, top);
    w.text(balanceLabel, 207, top);
    w.right(rand(balance, { prefix: true }), 377, top);
  });
  w.text("Interest, Charges and Fees", 32, 276);
  const interest = rows.filter((r) => r.category.includes("Interest")).reduce((t, r) => t + (r.moneyIn ?? 0), 0);
  w.text("Interest Received", 87, 287);
  w.right(rand(interest, { prefix: true }), 375, 287);
  w.text("Total Fees", 110, 298);
  w.right(rand(summary.fees, { prefix: true }), 375, 298);

  w.text("Money In Summary", 38, 382, { size: 9, bold: true });
  w.right(rand(summary.moneyIn, { prefix: true }), 265, 382, { size: 9, bold: true });
  w.text("Money Out Summary", 296, 382, { size: 9, bold: true });
  w.right(rand(summary.moneyOut, { prefix: true }), 522, 382, { size: 9, bold: true });
  byCategory(rows, (r) => r.moneyIn).forEach(([label, value], index) => {
    w.text(label, 32, 408 + index * 11.3);
    w.right(rand(value, { prefix: true }), 268, 408 + index * 11.3);
  });
  const out = byCategory(rows, (r) => r.moneyOut);
  out.push(["Fees", summary.fees]);
  out.forEach(([label, value], index) => {
    w.text(label, 290, 408 + index * 11.3);
    w.right(rand(value, { prefix: true }), 526, 408 + index * 11.3);
  });
  w.text("Fee Summary", 296, 660, { size: 9, bold: true });
  w.right(rand(summary.fees, { prefix: true }), 523, 660, { size: 9, bold: true });
}

/** A list of upcoming debit orders: dated, but NOT posted transactions. */
function scheduledPayments(w: Writer, rows: readonly Row[]): void {
  w.text("Scheduled Payments", 38, 41, { size: 9, bold: true });
  w.text("Upcoming Debit Orders", 32, 61);
  rows
    .filter((r) => r.description[0]?.startsWith("Debit Order"))
    .slice(0, 6)
    .forEach((row, index) => {
      const top = 72 + index * 11.3;
      w.text(dmy(row.date), 32, top);
      w.text((row.description[0] ?? "").replace("Debit Order: ", ""), 77, top);
      w.right(rand(row.moneyOut ?? 0, { prefix: true }), 268, top);
    });
  w.text("Spending Summary", 38, 278, { size: 9, bold: true });
  byCategory(rows, (r) => r.moneyOut)
    .slice(0, 8)
    .forEach(([label, value], index) => {
      w.right(label, 103, 304 + index * 12.3);
      w.right(rand(value, { prefix: true }), 526, 304 + index * 12.3);
    });
}

function transactionPages(w: Writer, rows: readonly Row[], opening: number): void {
  w.text("Transaction History", 38, 567, { size: 9, bold: true });
  let top = 594;
  header(w, top);
  let balance = opening;
  for (const row of rows) {
    const lines = Math.max(row.description.length, row.category.length);
    if (top + ROW_STEP * lines > TABLE_BOTTOM) {
      vatNote(w, top + ROW_STEP + 2);
      w.newPage();
      top = 35;
      header(w, top);
    }
    top += ROW_STEP;
    balance += (row.moneyIn ?? 0) + (row.moneyOut ?? 0) + (row.fee ?? 0);
    w.text(dmy(row.date), COLUMNS.date, top);
    row.description.forEach((line, index) => {
      w.text(line, COLUMNS.description, top + index * ROW_STEP);
    });
    row.category.forEach((line, index) => {
      w.text(line, COLUMNS.category, top + index * ROW_STEP);
    });
    if (row.moneyIn !== undefined) w.right(rand(row.moneyIn), COLUMNS.moneyIn, top);
    if (row.moneyOut !== undefined) w.right(rand(row.moneyOut), COLUMNS.moneyOut, top);
    if (row.vat === true && row.moneyOut !== undefined) w.text("*", COLUMNS.moneyOut + 1, top);
    if (row.fee !== undefined) w.right(rand(row.fee), COLUMNS.fee, top);
    w.right(rand(balance), COLUMNS.balance, top);
    top += ROW_STEP * (lines - 1);
  }
  vatNote(w, top + ROW_STEP + 2);
  // Card purchases still pending: dated, but not on the statement balance.
  const pendingTop = Math.min(top + 40, TABLE_BOTTOM - 40);
  w.text("Pending Card Transactions", 38, pendingTop, { size: 9, bold: true });
  w.text(dmy(rows.at(-1)?.date ?? "2026-01-01"), 32, pendingTop + 26);
  w.text("Sample Grocer Rosebank (Card 4321)", 78, pendingTop + 26);
  w.right("-R123.45", 526, pendingTop + 26);
}

async function fonts(document: PDFDocument): Promise<Fonts> {
  return { regular: await document.embedFont(StandardFonts.Helvetica), bold: await document.embedFont(StandardFonts.HelveticaBold) };
}

type CapitecOptions = { readonly moneyInSummaryOffset?: number; readonly password?: string };

async function capitecStatement(account: Account, from: string, to: string, rows: readonly Row[], options: CapitecOptions = {}) {
  const document = await PDFDocument.create({ updateMetadata: false });
  const w = new Writer(document, await fonts(document));
  const summary = summarise(rows, account.opening);
  summaryPage(w, account, from, to, rows, { ...summary, moneyIn: summary.moneyIn + (options.moneyInSummaryOffset ?? 0) });
  w.newPage();
  scheduledPayments(w, rows);
  transactionPages(w, rows, account.opening);
  footers(w);
  if (options.password !== undefined) document.encrypt({ userPassword: options.password, ownerPassword: `${options.password}-owner` });
  return document.save({ useObjectStreams: false });
}

/* ---------- FNB ---------- */

type FnbRow = {
  readonly day: number;
  /** Empty when FNB draws it as a picture, as newer PDFs do for fee names. */
  readonly description: string;
  readonly reference?: string;
  readonly amount: number; // cents, negative is money out
  readonly isFee?: boolean;
};

function generateFnbRows(): FnbRow[] {
  const random = prng(61);
  const rows: FnbRow[] = [];
  for (let day = 1; day <= 30; day += 1) {
    const add = (description: string, amount: number, extra: Partial<FnbRow> = {}) => rows.push({ day, description, amount, ...extra });
    if (day === 1) {
      add("DebiCheck Sample Home Loans 4000000001", -650_000);
      add("Internal Debit Order Sample Life Cover", -45_000);
      add("#Monthly Account Fee", -11_000, { isFee: true });
    }
    if (day === 4) add("FNB App Prepaid Airtime 0000000000", -9_900);
    if (day === 5) add("Electricity Prepaid Electricity 00000000000", -50_000);
    if (day === 8) add("ATM Cash 00000000", -50_000, { reference: "400000*4321" });
    // More than the balance, so the account is overdrawn until payday.
    if (day === 20) add("FNB App Payment To Sample Landlord", -700_000, { reference: "Sample Rent" });
    if (day === 22) add("Schd Trxn No Av Bal Pmt To Sample Levies", 0);
    if (day === 25) add("Magtape Credit Sample Employer Salary", 1_845_000);
    if (day % 7 === 2) add("FNB App Payment To Sample Friend", -cents(random, 100, 400), { reference: "SAMPLEREF01" });
    if (day % 2 === 0) {
      const shop = pick(random, CARD_SHOPS);
      add(`POS Purchase ${shop.name}`, -cents(random, shop.min, shop.max / 2), {
        reference: `400000*4321 ${String(Math.max(1, day - 2)).padStart(2, "0")} Nov`,
      });
    }
    if (day === 30) add("", -2_640, { isFee: true });
  }
  return rows;
}

const commas = (value: number) => rand(Math.abs(value)).replaceAll(" ", ",");

/** The other side of capitec-3-month's R157.97 payment on 30 Nov: money moved between the user's own accounts. */
const FNB_TRANSFER_IN: FnbRow = { day: 30, description: "FNB App Payment From Sample Nobody", amount: 15_797 };

async function fnbStatement(rows: readonly FnbRow[]): Promise<Uint8Array> {
  const account = "62000000000";
  const document = await PDFDocument.create({ updateMetadata: false });
  const w = new Writer(document, await fonts(document));
  const opening = 1_250_000;
  const closing = rows.reduce((total, row) => total + row.amount, opening);
  const sum = (keep: (row: FnbRow) => boolean) => rows.filter(keep).reduce((total, row) => total + row.amount, 0);
  const marked = (value: number) => `${commas(value)} ${value < 0 ? "Dr" : "Cr"}`;
  /** The amount, then its "Cr" as a run of its own; money out has no marker. */
  const figure = (value: number, rightEdge: number, top: number) => {
    w.right(commas(value), rightEdge, top, { size: 6.5 });
    if (value > 0) w.text("Cr", rightEdge + 1, top, { size: 6.5 });
  };
  const tableHeader = (top: number) => {
    w.text("Transactions in RAND (ZAR)", 11, top, { size: 7.5, bold: true });
    w.text("Accrued", 548, top + 14, { size: 7.5 });
    [["Date", 16], ["Description", 209], ["Amount", 437], ["Balance", 499], ["Bank", 554]].forEach(([label, x]) => {
      w.text(String(label), Number(x), top + 23, { size: 7.5 });
    });
    w.text("Charges", 548, top + 32, { size: 7.5 });
  };

  w.newPage();
  w.text("MS N NOBODY", 60, 132, { size: 9 });
  w.text("fnb.co.za", 409, 139);
  w.right(`FNB Sample Current Account : ${account}`, 582, 275);
  w.right("Statement Period : 1 November 2026 to 30 November 2026", 582, 298);
  w.right("Statement Date : 30 November 2026", 582, 307);
  const charges: [string, number][] = [["Service Fees", sum((r) => r.isFee === true)], ["Cash Deposit Fees", 0], ["Cash Handling Fees", 0], ["Other Fees", 0]];
  charges.forEach(([label, value], index) => {
    w.text(label, 227, 332 + index * 9.4);
    w.right(value === 0 ? "0.00" : marked(value), 428, 332 + index * 9.4);
  });
  w.text("Opening Balance", 20, 332);
  w.right(marked(opening), 220, 332);
  w.text("Closing Balance", 20, 341.4);
  w.right(marked(closing), 220, 341.4);

  tableHeader(385);
  let top = 420;
  let balance = opening;
  for (const row of rows) {
    if (top > 660) {
      w.newPage();
      tableHeader(25);
      top = 60;
    }
    top += 9.8;
    balance += row.amount;
    w.text(`${String(row.day).padStart(2, "0")} Nov`, 12, top, { size: 6.5 });
    if (row.description !== "") w.text(row.description, 38, top, { size: 6.5 });
    if (row.reference !== undefined) w.text(row.reference, 309, top, { size: 6.5 });
    figure(row.amount, 473, top);
    figure(balance, 536, top);
    // Accrued, not charged yet: it must never be read as money out.
    if (row.description.startsWith("ATM Cash")) w.text("26.40", 568, top, { size: 6.5 });
  }
  w.text("Closing Balance", 45, top + 14, { bold: true });
  w.right(`${commas(closing)}Cr`, 545, top + 14, { bold: true });
  w.text("Turnover for Statement Period", 102, top + 33, { bold: true });
  w.text(`No. Credit Transactions ${rows.filter((r) => r.amount > 0).length}`, 104, top + 42, { size: 7.5 });
  w.right(marked(sum((r) => r.amount > 0)), 494, top + 42, { size: 7.5 });
  w.text(`No. Debit Transactions ${rows.filter((r) => r.amount <= 0).length}`, 104, top + 52, { size: 7.5 });
  w.right(marked(sum((r) => r.amount < 0)), 494, top + 52, { size: 7.5 });
  w.text("First National Bank - a division of FirstRand Bank Limited. Sample fixture only.", 13, top + 100);
  return document.save();
}

async function otherBankStatement(): Promise<Uint8Array> {
  const document = await PDFDocument.create({ updateMetadata: false });
  const w = new Writer(document, await fonts(document));
  w.newPage();
  w.text("Sample Mutual Bank", 40, 50, { size: 16, bold: true });
  w.text("Cheque Account Statement", 40, 72, { size: 10 });
  w.text("Account holder: S Sample    Account: 9990001112", 40, 92);
  ["Posting Date", "Details", "Debit", "Credit", "Balance"].forEach((label, index) => {
    w.text(label, 40 + index * 105, 130, { bold: true });
  });
  const random = prng(7);
  let balance = 250_000;
  for (let index = 0; index < 20; index += 1) {
    const amount = -cents(random, 10, 400);
    balance += amount;
    const top = 145 + index * 12;
    w.text(`2026-10-${String(index + 1).padStart(2, "0")}`, 40, top);
    w.text(`SAMPLE MERCHANT ${index + 1}`, 145, top);
    w.text(rand(-amount), 250, top);
    w.text(rand(balance), 460, top);
  }
  return document.save();
}

/** A tiny grey PNG (no text anywhere): stands in for a phone photo of a statement. */
function scannedPng(width: number, height: number): Uint8Array {
  const crcTable = Array.from({ length: 256 }, (_, n) => {
    let c = n;
    for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    return c >>> 0;
  });
  const crc = (bytes: Uint8Array) => {
    let c = 0xffffffff;
    for (const byte of bytes) c = (crcTable[(c ^ byte) & 0xff] ?? 0) ^ (c >>> 8);
    return (c ^ 0xffffffff) >>> 0;
  };
  const chunk = (type: string, data: Uint8Array) => {
    const body = new Uint8Array([...Buffer.from(type, "ascii"), ...data]);
    const out = Buffer.alloc(12 + data.length);
    out.writeUInt32BE(data.length, 0);
    out.set(body, 4);
    out.writeUInt32BE(crc(body), 8 + data.length);
    return out;
  };
  const raw = Buffer.alloc((width + 1) * height);
  for (let y = 0; y < height; y += 1) {
    raw[y * (width + 1)] = 0;
    for (let x = 0; x < width; x += 1) {
      // Light paper with darker "text" bands.
      const band = y % 12 < 4 && x > 10 && x < width - 10 && (x * 7 + y) % 23 > 4;
      raw[y * (width + 1) + 1 + x] = band ? 70 : 235;
    }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr.set([8, 0, 0, 0, 0], 8); // 8-bit greyscale
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", ihdr),
    chunk("IDAT", deflateSync(raw)),
    chunk("IEND", new Uint8Array()),
  ]);
}

async function scannedStatement(): Promise<Uint8Array> {
  const document = await PDFDocument.create({ updateMetadata: false });
  const image = await document.embedPng(scannedPng(306, 396));
  const page = document.addPage([PAGE_WIDTH, PAGE_HEIGHT]);
  page.drawImage(image, { x: 0, y: 0, width: PAGE_WIDTH, height: PAGE_HEIGHT });
  return document.save();
}

const ACCOUNTS = {
  main: { number: "1000200030", holder: "MR S SAMPLE", seed: 11, opening: 1_234_567 },
  shared: { number: "1000200048", holder: "MS T TESTER", seed: 23, opening: 845_000 },
  locked: { number: "1000200056", holder: "MR P PLACEHOLDER", seed: 37, opening: 502_300 },
  mismatch: { number: "1000200064", holder: "MS F FICTIONAL", seed: 41, opening: 99_900 },
  long: { number: "1000200072", holder: "MR L LONGFORM", seed: 53, opening: 2_500_000 },
} as const satisfies Record<string, Account>;

function balanceBefore(account: Account, rows: readonly Row[], date: string): number {
  return rows
    .filter((row) => row.date < date)
    .reduce((t, row) => t + (row.moneyIn ?? 0) + (row.moneyOut ?? 0) + (row.fee ?? 0), account.opening);
}

async function main(): Promise<void> {
  mkdirSync(OUT, { recursive: true });
  const write = (name: string, bytes: Uint8Array) => {
    writeFileSync(join(OUT, name), bytes);
    console.log(`wrote fixtures/${name}`);
  };

  const quarter = generateRows(ACCOUNTS.main, "2026-09-01", "2026-11-30");
  write("capitec-3-month.fake.pdf", await capitecStatement(ACCOUNTS.main, "2026-09-01", "2026-11-30", quarter));
  // October only, cut from the same account: the overlapping-statement case.
  const october = quarter.filter((row) => row.date.startsWith("2026-10"));
  const octoberAccount = { ...ACCOUNTS.main, opening: balanceBefore(ACCOUNTS.main, quarter, "2026-10-01") };
  write("capitec-1-month-overlap.fake.pdf", await capitecStatement(octoberAccount, "2026-10-01", "2026-10-31", october));

  const shared = generateRows(ACCOUNTS.shared, "2026-11-01", "2026-11-30");
  write("capitec-share.fake.pdf", await capitecStatement(ACCOUNTS.shared, "2026-11-01", "2026-11-30", shared));

  const locked = generateRows(ACCOUNTS.locked, "2026-10-01", "2026-11-30");
  write(
    "capitec-password.fake.pdf",
    await capitecStatement(ACCOUNTS.locked, "2026-10-01", "2026-11-30", locked, { password: FIXTURE_PASSWORD }),
  );

  const mismatch = generateRows(ACCOUNTS.mismatch, "2026-11-01", "2026-11-30");
  write(
    "capitec-totals-mismatch.fake.pdf",
    await capitecStatement(ACCOUNTS.mismatch, "2026-11-01", "2026-11-30", mismatch, { moneyInSummaryOffset: 10_000 }),
  );

  // Two years: a slow import, for the progress screen, Cancel and timing on a phone.
  const long = generateRows(ACCOUNTS.long, "2024-12-01", "2026-11-30");
  write("capitec-24-month.fake.pdf", await capitecStatement(ACCOUNTS.long, "2024-12-01", "2026-11-30", long));

  write("fnb-1-month.fake.pdf", await fnbStatement(generateFnbRows()));
  write("fnb-own-transfer.fake.pdf", await fnbStatement([...generateFnbRows(), FNB_TRANSFER_IN]));
  write("other-bank.fake.pdf", await otherBankStatement());
  write("scanned-image.fake.pdf", await scannedStatement());
}

await main();
