import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

/** The synthetic statements written by scripts/generate-fixtures.ts (invented data only). */
export const FIXTURES_DIR = join(dirname(fileURLToPath(import.meta.url)), "..", "..", "fixtures");

export const FIXTURES = {
  threeMonth: "capitec-3-month.fake.pdf",
  octoberOverlap: "capitec-1-month-overlap.fake.pdf",
  share: "capitec-share.fake.pdf",
  twoYears: "capitec-24-month.fake.pdf",
  password: "capitec-password.fake.pdf",
  totalsMismatch: "capitec-totals-mismatch.fake.pdf",
  fnb: "fnb-1-month.fake.pdf",
  /** The same month plus R157.97 in on 30 Nov, which threeMonth pays out that day. */
  fnbOwnTransfer: "fnb-own-transfer.fake.pdf",
  otherBank: "other-bank.fake.pdf",
  scanned: "scanned-image.fake.pdf",
} as const;

/** The synthetic password of capitec-password.fake.pdf. */
export const FIXTURE_PASSWORD = "Sample-1234";

export function readFixture(name: string): Uint8Array<ArrayBuffer> {
  return new Uint8Array(readFileSync(join(FIXTURES_DIR, name)));
}
