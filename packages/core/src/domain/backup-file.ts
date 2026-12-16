import { BackupError } from "./backup-error";

// Envelope v1 layout (docs/architecture.md "Backup file format"): header | AES-GCM ciphertext+tag | SHA-256 of everything before it.

/** "CHECKZY" in ASCII: the first 7 bytes of every backup. */
export const BACKUP_MAGIC = Uint8Array.from([0x43, 0x48, 0x45, 0x43, 0x4b, 0x5a, 0x59]);
export const BACKUP_FORMAT_VERSION = 1;
/** KDF id 1: PBKDF2-HMAC-SHA256. */
export const KDF_PBKDF2_SHA256 = 1;
/** OWASP Password Storage Cheat Sheet (2023+) figure for PBKDF2-HMAC-SHA256. */
export const PBKDF2_ITERATIONS = 600_000;
/** Bounds a reader accepts, so a crafted header can neither weaken nor hang a restore. */
export const MIN_PBKDF2_ITERATIONS = 100_000;
export const MAX_PBKDF2_ITERATIONS = 10_000_000;
export const SALT_BYTES = 16;
/** 96-bit GCM nonce, as NIST SP 800-38D recommends. */
export const NONCE_BYTES = 12;
export const GCM_TAG_BYTES = 16;
export const CHECKSUM_BYTES = 32;

const MAGIC_END = BACKUP_MAGIC.length;
const HEADER_BYTES = MAGIC_END + 1 + 1 + 4 + 1 + SALT_BYTES + 1 + NONCE_BYTES;

export interface KdfParams {
  readonly algorithm: "pbkdf2-sha256";
  readonly iterations: number;
  readonly salt: Uint8Array;
}

export interface BackupHeader {
  readonly formatVersion: number;
  readonly kdf: KdfParams;
  readonly nonce: Uint8Array;
}

export interface ParsedBackupFile {
  readonly header: BackupHeader;
  /** The header bytes exactly as stored: AES-GCM's additional authenticated data. */
  readonly headerBytes: Uint8Array;
  readonly ciphertext: Uint8Array;
  /** Header and ciphertext: what the trailing checksum covers. */
  readonly checksummed: Uint8Array;
  readonly checksum: Uint8Array;
}

/** Serialises a v1 header; it is also the AAD, so any change to it fails decryption. */
export function encodeBackupHeader(header: BackupHeader): Uint8Array {
  if (header.kdf.salt.length !== SALT_BYTES) throw new RangeError(`Salt must be ${String(SALT_BYTES)} bytes`);
  if (header.nonce.length !== NONCE_BYTES) throw new RangeError(`Nonce must be ${String(NONCE_BYTES)} bytes`);
  if (!isAcceptedIterations(header.kdf.iterations)) throw new RangeError("PBKDF2 iterations out of range");
  const bytes = new Uint8Array(HEADER_BYTES);
  const view = new DataView(bytes.buffer);
  bytes.set(BACKUP_MAGIC, 0);
  let offset = MAGIC_END;
  bytes[offset++] = header.formatVersion;
  bytes[offset++] = KDF_PBKDF2_SHA256;
  view.setUint32(offset, header.kdf.iterations, false);
  offset += 4;
  bytes[offset++] = SALT_BYTES;
  bytes.set(header.kdf.salt, offset);
  offset += SALT_BYTES;
  bytes[offset++] = NONCE_BYTES;
  bytes.set(header.nonce, offset);
  return bytes;
}

/** header | ciphertext | checksum, as one file. */
export function joinBackupFile(headerBytes: Uint8Array, ciphertext: Uint8Array, checksum: Uint8Array): Uint8Array {
  if (checksum.length !== CHECKSUM_BYTES) throw new RangeError(`Checksum must be ${String(CHECKSUM_BYTES)} bytes`);
  const file = new Uint8Array(headerBytes.length + ciphertext.length + CHECKSUM_BYTES);
  file.set(headerBytes, 0);
  file.set(ciphertext, headerBytes.length);
  file.set(checksum, headerBytes.length + ciphertext.length);
  return file;
}

function isAcceptedIterations(iterations: number): boolean {
  return Number.isInteger(iterations) && iterations >= MIN_PBKDF2_ITERATIONS && iterations <= MAX_PBKDF2_ITERATIONS;
}

function startsWithMagic(bytes: Uint8Array): boolean {
  return bytes.length >= MAGIC_END && BACKUP_MAGIC.every((byte, index) => bytes[index] === byte);
}

function damaged(reason: string): BackupError {
  return new BackupError("damaged", `Backup file is damaged: ${reason}`);
}

/** Splits a file into its parts; throws not-a-backup, newer-version or damaged. Does not verify the checksum. */
export function parseBackupFile(file: Uint8Array): ParsedBackupFile {
  if (!startsWithMagic(file)) throw new BackupError("not-a-backup", "Not a Checkzy backup (signature missing)");
  if (file.length <= MAGIC_END) throw damaged("no version byte");
  const formatVersion = file[MAGIC_END] ?? 0;
  if (formatVersion > BACKUP_FORMAT_VERSION) {
    throw new BackupError("newer-version", `Backup format ${String(formatVersion)} is newer than ${String(BACKUP_FORMAT_VERSION)}`);
  }
  if (formatVersion < 1) throw damaged("unknown format version");
  if (file.length < HEADER_BYTES + GCM_TAG_BYTES + CHECKSUM_BYTES) throw damaged("too short");

  const view = new DataView(file.buffer, file.byteOffset, file.byteLength);
  let offset = MAGIC_END + 1;
  const kdfId = file[offset++];
  if (kdfId !== KDF_PBKDF2_SHA256) throw damaged("unknown key derivation");
  const iterations = view.getUint32(offset, false);
  offset += 4;
  if (!isAcceptedIterations(iterations)) throw damaged("key derivation cost out of range");
  if (file[offset++] !== SALT_BYTES) throw damaged("unexpected salt length");
  const salt = file.slice(offset, offset + SALT_BYTES);
  offset += SALT_BYTES;
  if (file[offset++] !== NONCE_BYTES) throw damaged("unexpected nonce length");
  const nonce = file.slice(offset, offset + NONCE_BYTES);

  const checksumStart = file.length - CHECKSUM_BYTES;
  return {
    header: { formatVersion, kdf: { algorithm: "pbkdf2-sha256", iterations, salt }, nonce },
    headerBytes: file.slice(0, HEADER_BYTES),
    ciphertext: file.slice(HEADER_BYTES, checksumStart),
    checksummed: file.slice(0, checksumStart),
    checksum: file.slice(checksumStart),
  };
}
