import { BACKUP_DATA_VERSION, BACKUP_PAYLOAD_FORMAT, decodeBackupPayload, encodeBackupPayload, type BackupData, type BackupPayload } from "../domain/backup-data";
import { BackupError } from "../domain/backup-error";
import {
  BACKUP_FORMAT_VERSION,
  encodeBackupHeader,
  joinBackupFile,
  NONCE_BYTES,
  parseBackupFile,
  PBKDF2_ITERATIONS,
  SALT_BYTES,
  type BackupHeader,
} from "../domain/backup-file";
import { localIsoDate } from "../domain/calendar";
import { checkNewPassphrase } from "../domain/passphrase";
import type { BackupDataStore, BackupFileSaver, PassphraseCipher, RandomBytes } from "../ports/backup";
import type { Clock } from "../ports/clock";
import type { Hasher } from "../ports/hasher";
import type { SettingsRepository } from "../ports/settings-repository";
import { SETTINGS_KEYS } from "./app-settings";

/** Settings that describe this phone, not the user's data: never backed up. */
const DEVICE_SETTINGS: ReadonlySet<string> = new Set([SETTINGS_KEYS.lastBackupAt]);

export const BACKUP_FILE_EXTENSION = ".checkzy";

export interface BackupCryptoDeps {
  readonly cipher: PassphraseCipher;
  readonly hasher: Hasher;
}

export interface CreateBackupDeps extends BackupCryptoDeps {
  readonly data: BackupDataStore;
  readonly randomBytes: RandomBytes;
  readonly clock: Clock;
}

export interface BackUpDeps extends CreateBackupDeps {
  readonly saver: BackupFileSaver;
  readonly settings: SettingsRepository;
}

export interface RestoreDeps extends BackupCryptoDeps {
  readonly data: BackupDataStore;
}

/** "checkzy-backup-2026-12-16.checkzy": the name the save dialog suggests. */
export function backupFileName(now: Date): string {
  return `checkzy-backup-${localIsoDate(now)}${BACKUP_FILE_EXTENSION}`;
}

function hexToBytes(hex: string): Uint8Array {
  return Uint8Array.from(hex.match(/../g) ?? [], (pair) => Number.parseInt(pair, 16));
}

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
}

function freshBytes(randomBytes: RandomBytes, length: number): Uint8Array {
  const bytes = randomBytes(length);
  if (bytes.length !== length) throw new Error(`Expected ${String(length)} random bytes, got ${String(bytes.length)}`);
  return bytes;
}

function withoutDeviceSettings(data: BackupData): BackupData {
  return { ...data, settings: data.settings.filter((setting) => !DEVICE_SETTINGS.has(setting.key)) };
}

/** Exports everything and seals it: a fresh salt and nonce every time, the header authenticated as AAD. */
export async function createBackupFile(deps: CreateBackupDeps, passphrase: string): Promise<{ bytes: Uint8Array; createdAt: string }> {
  const createdAt = deps.clock.now().toISOString();
  const payload: BackupPayload = {
    format: BACKUP_PAYLOAD_FORMAT,
    dataVersion: BACKUP_DATA_VERSION,
    createdAt,
    data: withoutDeviceSettings(await deps.data.exportData()),
  };
  const header: BackupHeader = {
    formatVersion: BACKUP_FORMAT_VERSION,
    kdf: { algorithm: "pbkdf2-sha256", iterations: PBKDF2_ITERATIONS, salt: freshBytes(deps.randomBytes, SALT_BYTES) },
    nonce: freshBytes(deps.randomBytes, NONCE_BYTES),
  };
  const headerBytes = encodeBackupHeader(header);
  const plaintext = encodeBackupPayload(payload);
  try {
    const ciphertext = await deps.cipher.encrypt({ passphrase, kdf: header.kdf, nonce: header.nonce, additionalData: headerBytes, plaintext });
    const body = new Uint8Array(headerBytes.length + ciphertext.length);
    body.set(headerBytes, 0);
    body.set(ciphertext, headerBytes.length);
    const checksum = hexToBytes(await deps.hasher.sha256Hex(body));
    return { bytes: joinBackupFile(headerBytes, ciphertext, checksum), createdAt };
  } finally {
    // Best effort: the plaintext export does not outlive the call.
    plaintext.fill(0);
  }
}

/** "Back up now": checks the passphrase rule, seals, lets the user pick where to save, then records the time. */
export async function backUp(deps: BackUpDeps, passphrase: string, confirmation: string): Promise<"saved" | "cancelled"> {
  const problem = checkNewPassphrase(passphrase, confirmation);
  if (problem !== null) throw new BackupError("weak-passphrase", `Passphrase rejected: ${problem}`);
  const { bytes, createdAt } = await createBackupFile(deps, passphrase);
  const result = await deps.saver.save({ fileName: backupFileName(deps.clock.now()), bytes });
  if (result === "saved") await deps.settings.set(SETTINGS_KEYS.lastBackupAt, createdAt);
  return result;
}

/** Opens a backup file: signature and version, then the checksum (damaged), then GCM (wrong passphrase), then the data. */
export async function readBackupFile(deps: BackupCryptoDeps, file: Uint8Array, passphrase: string): Promise<BackupPayload> {
  const parsed = parseBackupFile(file);
  // The checksum is unkeyed: it tells a damaged file from a wrong passphrase; GCM is what proves integrity.
  if ((await deps.hasher.sha256Hex(parsed.checksummed)) !== bytesToHex(parsed.checksum)) {
    throw new BackupError("damaged", "Backup checksum does not match");
  }
  const plaintext = await deps.cipher.decrypt({
    passphrase,
    kdf: parsed.header.kdf,
    nonce: parsed.header.nonce,
    additionalData: parsed.headerBytes,
    ciphertext: parsed.ciphertext,
  });
  try {
    return decodeBackupPayload(plaintext);
  } finally {
    plaintext.fill(0);
  }
}

/** Restore: everything is checked before the database is touched, then ONE transaction replaces all data. */
export async function restoreBackup(deps: RestoreDeps, file: Uint8Array, passphrase: string): Promise<{ transactions: number; createdAt: string }> {
  const payload = await readBackupFile(deps, file, passphrase);
  const data = withoutDeviceSettings(payload.data);
  // The file just restored from is a backup that exists, so it counts as the last backup.
  await deps.data.replaceAll({ ...data, settings: [...data.settings, { key: SETTINGS_KEYS.lastBackupAt, value: payload.createdAt }] });
  return { transactions: data.transactions.length, createdAt: payload.createdAt };
}
