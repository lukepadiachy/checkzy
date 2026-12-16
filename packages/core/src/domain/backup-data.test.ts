import { describe, expect, it } from "vitest";
import { BACKUP_DATA_VERSION, decodeBackupPayload, encodeBackupPayload, type BackupData, type BackupPayload } from "./backup-data";
import { BackupError } from "./backup-error";

const sampleData: BackupData = {
  categories: [{ id: "groceries", label: "Groceries", sortOrder: 1 }],
  statements: [
    {
      id: "st-1",
      bankId: "capitec",
      periodStart: "2026-09-11",
      periodEnd: "2026-12-11",
      importedAt: "2026-12-12T08:00:00.000Z",
      accountRef: "ref",
      fileSha256: "abc",
      transactionCount: 1,
    },
  ],
  transactions: [
    {
      id: "tx-1",
      statementId: "st-1",
      date: "2026-10-02",
      description: "SAMPLE GROCER",
      amountCents: -12_345,
      balanceCents: 100_000,
      categoryId: "groceries",
      categorySource: "user",
    },
  ],
  merchantRules: [{ merchantKey: "sample grocer", merchantName: "Sample Grocer", categoryId: "groceries" }],
  subscriptionStates: [{ id: "sampleflix", status: "cancelled", reminder: true }],
  settings: [{ key: "payday", value: "day:25" }],
};

const payload: BackupPayload = { format: "checkzy-backup", dataVersion: BACKUP_DATA_VERSION, createdAt: "2026-12-16T08:00:00.000Z", data: sampleData };

function withData(change: (data: Record<string, unknown>) => void): Uint8Array {
  const json = JSON.parse(JSON.stringify(payload)) as { data: Record<string, unknown> };
  change(json.data);
  return new TextEncoder().encode(JSON.stringify(json));
}

function firstRow(data: Record<string, unknown>, table: string): Record<string, unknown> {
  const [row] = data[table] as Record<string, unknown>[];
  if (row === undefined) throw new Error(`${table} is empty`);
  return row;
}

function decodeError(bytes: Uint8Array): BackupError {
  try {
    decodeBackupPayload(bytes);
  } catch (error) {
    if (error instanceof BackupError) return error;
    throw error;
  }
  throw new Error("expected a BackupError");
}

describe("backup payload", () => {
  it("round-trips every table", () => {
    expect(decodeBackupPayload(encodeBackupPayload(payload))).toEqual(payload);
  });

  it("refuses a newer data version with newer-version", () => {
    const bytes = new TextEncoder().encode(JSON.stringify({ ...payload, dataVersion: BACKUP_DATA_VERSION + 1 }));
    expect(decodeError(bytes).code).toBe("newer-version");
  });

  it("treats a data version with no upgrade path as damaged", () => {
    const bytes = new TextEncoder().encode(JSON.stringify({ ...payload, dataVersion: 0 }));
    expect(decodeError(bytes).code).toBe("damaged");
  });

  it.each([
    ["fractional cents", (d: Record<string, unknown>) => (firstRow(d, "transactions")["amountCents"] = 12.5)],
    ["a non-ISO date", (d: Record<string, unknown>) => (firstRow(d, "transactions")["date"] = "02/10/2026")],
    ["an unknown subscription status", (d: Record<string, unknown>) => (firstRow(d, "subscriptionStates")["status"] = "paused")],
    ["a missing table", (d: Record<string, unknown>) => delete d["settings"]],
    ["a transaction in a category the file does not have", (d: Record<string, unknown>) => (firstRow(d, "transactions")["categoryId"] = "nope")],
    ["a transaction of a statement the file does not have", (d: Record<string, unknown>) => (firstRow(d, "transactions")["statementId"] = "nope")],
    ["an unknown category source", (d: Record<string, unknown>) => (firstRow(d, "transactions")["categorySource"] = "magic")],
  ])("refuses %s as damaged", (_label, change) => {
    expect(decodeError(withData(change)).code).toBe("damaged");
  });

  it("refuses JSON that is not a Checkzy payload as damaged", () => {
    expect(decodeError(new TextEncoder().encode('{"hello":1}')).code).toBe("damaged");
    expect(decodeError(Uint8Array.from([0xff, 0xfe, 0x00])).code).toBe("damaged");
  });
});
