import { BackupError } from "./backup-error";
import type { Category } from "./category";
import type { MerchantRule } from "./merchant";
import type { Statement } from "./statement";
import { isSubscriptionStatus, type SubscriptionState } from "./subscriptions";
import { isCategorySource, type CategorySource, type IsoDate } from "./transaction";

/** Version of the logical data inside the envelope; bump it (and add an upgrade step) when its shape changes. */
export const BACKUP_DATA_VERSION = 1;
export const BACKUP_PAYLOAD_FORMAT = "checkzy-backup";

/** A transaction as backed up: plain cents, no derived columns (the merchant key is recomputed on restore). */
export interface BackupTransaction {
  readonly id: string;
  readonly statementId: string | null;
  readonly date: IsoDate;
  readonly description: string;
  readonly amountCents: number;
  readonly balanceCents: number | null;
  readonly categoryId: string | null;
  readonly categorySource: CategorySource | null;
}

export interface BackupSetting {
  readonly key: string;
  readonly value: string;
}

/** Every user table, logically; never the device database key. */
export interface BackupData {
  readonly categories: readonly Category[];
  readonly statements: readonly Statement[];
  readonly transactions: readonly BackupTransaction[];
  readonly merchantRules: readonly MerchantRule[];
  readonly subscriptionStates: readonly SubscriptionState[];
  readonly settings: readonly BackupSetting[];
}

export interface BackupPayload {
  readonly format: typeof BACKUP_PAYLOAD_FORMAT;
  readonly dataVersion: number;
  /** ISO 8601 date-time the backup was made. */
  readonly createdAt: string;
  readonly data: BackupData;
}

type Json = Readonly<Record<string, unknown>>;
// Upgrade steps for older data versions, keyed by the version they upgrade FROM (none yet: v1 is the first).
type UpgradeStep = (data: Json) => Json;
const UPGRADES: ReadonlyMap<number, UpgradeStep> = new Map();

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;
const encoder = new TextEncoder();
const decoder = new TextDecoder("utf-8", { fatal: true });

export function encodeBackupPayload(payload: BackupPayload): Uint8Array {
  return encoder.encode(JSON.stringify(payload));
}

class InvalidData extends Error {}

function fail(path: string): never {
  throw new InvalidData(`Invalid backup data at ${path}`);
}

function isRecord(value: unknown): value is Json {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function record(value: unknown, path: string): Json {
  return isRecord(value) ? value : fail(path);
}

function text(value: unknown, path: string): string {
  return typeof value === "string" ? value : fail(path);
}

function nonEmptyText(value: unknown, path: string): string {
  const result = text(value, path);
  return result.length > 0 ? result : fail(path);
}

function optionalText(value: unknown, path: string): string | null {
  return value === null ? null : text(value, path);
}

function cents(value: unknown, path: string): number {
  return typeof value === "number" && Number.isSafeInteger(value) ? value : fail(path);
}

function isoDateText(value: unknown, path: string): IsoDate {
  const result = text(value, path);
  return ISO_DATE.test(result) ? result : fail(path);
}

function list<T>(value: unknown, path: string, item: (entry: unknown, itemPath: string) => T): T[] {
  if (!Array.isArray(value)) fail(path);
  return (value as unknown[]).map((entry, index) => item(entry, `${path}[${String(index)}]`));
}

function toCategory(value: unknown, path: string): Category {
  const row = record(value, path);
  return { id: nonEmptyText(row["id"], `${path}.id`), label: text(row["label"], `${path}.label`), sortOrder: cents(row["sortOrder"], `${path}.sortOrder`) };
}

function toStatement(value: unknown, path: string): Statement {
  const row = record(value, path);
  return {
    id: nonEmptyText(row["id"], `${path}.id`),
    bankId: nonEmptyText(row["bankId"], `${path}.bankId`),
    periodStart: isoDateText(row["periodStart"], `${path}.periodStart`),
    periodEnd: isoDateText(row["periodEnd"], `${path}.periodEnd`),
    importedAt: text(row["importedAt"], `${path}.importedAt`),
    accountRef: optionalText(row["accountRef"], `${path}.accountRef`),
    fileSha256: optionalText(row["fileSha256"], `${path}.fileSha256`),
    transactionCount: cents(row["transactionCount"], `${path}.transactionCount`),
  };
}

function toTransaction(value: unknown, path: string): BackupTransaction {
  const row = record(value, path);
  const categoryId = optionalText(row["categoryId"], `${path}.categoryId`);
  const source = row["categorySource"];
  if (source !== null && !isCategorySource(source)) fail(`${path}.categorySource`);
  const balance = row["balanceCents"];
  return {
    id: nonEmptyText(row["id"], `${path}.id`),
    statementId: optionalText(row["statementId"], `${path}.statementId`),
    date: isoDateText(row["date"], `${path}.date`),
    description: text(row["description"], `${path}.description`),
    amountCents: cents(row["amountCents"], `${path}.amountCents`),
    balanceCents: balance === null ? null : cents(balance, `${path}.balanceCents`),
    categoryId,
    // A source without a category means nothing; the database stores it as null.
    categorySource: categoryId === null ? null : source,
  };
}

function toMerchantRule(value: unknown, path: string): MerchantRule {
  const row = record(value, path);
  return {
    merchantKey: nonEmptyText(row["merchantKey"], `${path}.merchantKey`),
    merchantName: text(row["merchantName"], `${path}.merchantName`),
    categoryId: nonEmptyText(row["categoryId"], `${path}.categoryId`),
  };
}

function toSubscriptionState(value: unknown, path: string): SubscriptionState {
  const row = record(value, path);
  const status = row["status"];
  if (!isSubscriptionStatus(status)) fail(`${path}.status`);
  const reminder = row["reminder"];
  if (typeof reminder !== "boolean") fail(`${path}.reminder`);
  return { id: nonEmptyText(row["id"], `${path}.id`), status, reminder };
}

function toSetting(value: unknown, path: string): BackupSetting {
  const row = record(value, path);
  return { key: nonEmptyText(row["key"], `${path}.key`), value: text(row["value"], `${path}.value`) };
}

function toBackupData(value: unknown): BackupData {
  const data = record(value, "data");
  return {
    categories: list(data["categories"], "categories", toCategory),
    statements: list(data["statements"], "statements", toStatement),
    transactions: list(data["transactions"], "transactions", toTransaction),
    merchantRules: list(data["merchantRules"], "merchantRules", toMerchantRule),
    subscriptionStates: list(data["subscriptionStates"], "subscriptionStates", toSubscriptionState),
    settings: list(data["settings"], "settings", toSetting),
  };
}

function checkReferences(data: BackupData): BackupData {
  const categoryIds = new Set(data.categories.map((category) => category.id));
  const statementIds = new Set(data.statements.map((statement) => statement.id));
  data.transactions.forEach((row, index) => {
    if (row.statementId !== null && !statementIds.has(row.statementId)) fail(`transactions[${String(index)}].statementId`);
    if (row.categoryId !== null && !categoryIds.has(row.categoryId)) fail(`transactions[${String(index)}].categoryId`);
  });
  data.merchantRules.forEach((rule, index) => {
    if (!categoryIds.has(rule.categoryId)) fail(`merchantRules[${String(index)}].categoryId`);
  });
  return data;
}

/** Runs each upgrade step from `version` up to the current one; a gap in the chain is unrestorable. */
function upgrade(data: Json, version: number): Json {
  let current = data;
  for (let from = version; from < BACKUP_DATA_VERSION; from += 1) {
    const step = UPGRADES.get(from);
    if (step === undefined) throw new BackupError("damaged", `No upgrade from backup data version ${String(from)}`);
    current = step(current);
  }
  return current;
}

/** Decrypted bytes to a validated payload; throws newer-version or damaged. Every field is checked: the file is outside input. */
export function decodeBackupPayload(bytes: Uint8Array): BackupPayload {
  let parsed: unknown;
  try {
    parsed = JSON.parse(decoder.decode(bytes));
  } catch {
    throw new BackupError("damaged", "Backup payload is not valid UTF-8 JSON");
  }
  if (!isRecord(parsed) || parsed["format"] !== BACKUP_PAYLOAD_FORMAT) {
    throw new BackupError("damaged", "Backup payload has the wrong format marker");
  }
  const dataVersion = parsed["dataVersion"];
  if (typeof dataVersion !== "number" || !Number.isInteger(dataVersion) || dataVersion < 1) {
    throw new BackupError("damaged", "Backup payload has no valid data version");
  }
  if (dataVersion > BACKUP_DATA_VERSION) {
    throw new BackupError("newer-version", `Backup data version ${String(dataVersion)} is newer than ${String(BACKUP_DATA_VERSION)}`);
  }
  try {
    const createdAt = text(parsed["createdAt"], "createdAt");
    if (Number.isNaN(Date.parse(createdAt))) fail("createdAt");
    const data = checkReferences(toBackupData(upgrade(record(parsed["data"], "data"), dataVersion)));
    return { format: BACKUP_PAYLOAD_FORMAT, dataVersion: BACKUP_DATA_VERSION, createdAt, data };
  } catch (error) {
    if (error instanceof InvalidData) throw new BackupError("damaged", error.message);
    throw error;
  }
}
