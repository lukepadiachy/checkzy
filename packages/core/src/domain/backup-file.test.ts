import { describe, expect, it } from "vitest";
import { isBackupError } from "./backup-error";
import {
  BACKUP_FORMAT_VERSION,
  CHECKSUM_BYTES,
  encodeBackupHeader,
  GCM_TAG_BYTES,
  joinBackupFile,
  MAX_PBKDF2_ITERATIONS,
  NONCE_BYTES,
  parseBackupFile,
  PBKDF2_ITERATIONS,
  SALT_BYTES,
  type BackupHeader,
} from "./backup-file";

const header: BackupHeader = {
  formatVersion: BACKUP_FORMAT_VERSION,
  kdf: { algorithm: "pbkdf2-sha256", iterations: PBKDF2_ITERATIONS, salt: new Uint8Array(SALT_BYTES).fill(7) },
  nonce: new Uint8Array(NONCE_BYTES).fill(9),
};
const ciphertext = new Uint8Array(40).fill(3);
const checksum = new Uint8Array(CHECKSUM_BYTES).fill(5);

function file(): Uint8Array {
  return joinBackupFile(encodeBackupHeader(header), ciphertext, checksum);
}

function codeOf(action: () => unknown): string {
  try {
    action();
  } catch (error) {
    if (isBackupError(error)) return error.code;
    throw error;
  }
  return "no error";
}

describe("backup envelope v1", () => {
  it("starts with CHECKZY, the version, the KDF id and big-endian iterations", () => {
    const bytes = encodeBackupHeader(header);
    expect(new TextDecoder().decode(bytes.slice(0, 7))).toBe("CHECKZY");
    expect(bytes[7]).toBe(1);
    expect(bytes[8]).toBe(1);
    expect(new DataView(bytes.buffer).getUint32(9, false)).toBe(600_000);
    expect(bytes.length).toBe(43);
  });

  it("round-trips header, ciphertext and checksum", () => {
    const parsed = parseBackupFile(file());
    expect(parsed.header).toEqual(header);
    expect(parsed.headerBytes).toEqual(encodeBackupHeader(header));
    expect(parsed.ciphertext).toEqual(ciphertext);
    expect(parsed.checksum).toEqual(checksum);
    expect(parsed.checksummed.length).toBe(43 + ciphertext.length);
  });

  it("refuses a file without the signature as not a backup", () => {
    expect(codeOf(() => parseBackupFile(new TextEncoder().encode("%PDF-1.7 not a backup at all")))).toBe("not-a-backup");
    expect(codeOf(() => parseBackupFile(new Uint8Array()))).toBe("not-a-backup");
  });

  it("refuses a newer envelope version with newer-version", () => {
    const bytes = file();
    bytes[7] = BACKUP_FORMAT_VERSION + 1;
    expect(codeOf(() => parseBackupFile(bytes))).toBe("newer-version");
  });

  it("reports a truncated file as damaged", () => {
    expect(codeOf(() => parseBackupFile(file().slice(0, 43 + GCM_TAG_BYTES)))).toBe("damaged");
  });

  it("refuses an out-of-range PBKDF2 cost so a crafted header cannot hang or weaken a restore", () => {
    const bytes = file();
    new DataView(bytes.buffer).setUint32(9, MAX_PBKDF2_ITERATIONS + 1, false);
    expect(codeOf(() => parseBackupFile(bytes))).toBe("damaged");
    new DataView(bytes.buffer).setUint32(9, 1_000, false);
    expect(codeOf(() => parseBackupFile(bytes))).toBe("damaged");
  });

  it("refuses an unknown KDF id or nonce length as damaged", () => {
    const kdf = file();
    kdf[8] = 2;
    expect(codeOf(() => parseBackupFile(kdf))).toBe("damaged");
    const nonce = file();
    nonce[30] = 16;
    expect(codeOf(() => parseBackupFile(nonce))).toBe("damaged");
  });

  it("will not write a header with a short salt or nonce", () => {
    expect(() => encodeBackupHeader({ ...header, nonce: new Uint8Array(8) })).toThrow(RangeError);
    expect(() => encodeBackupHeader({ ...header, kdf: { ...header.kdf, salt: new Uint8Array(4) } })).toThrow(RangeError);
  });
});
