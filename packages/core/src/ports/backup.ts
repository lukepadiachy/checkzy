import type { BackupData } from "../domain/backup-data";
import type { KdfParams } from "../domain/backup-file";

export interface SealInput {
  readonly passphrase: string;
  readonly kdf: KdfParams;
  readonly nonce: Uint8Array;
  /** Authenticated but not encrypted: the file header. */
  readonly additionalData: Uint8Array;
}

/** PBKDF2-SHA256 key derivation + AES-256-GCM (WebCrypto on the phone). */
export interface PassphraseCipher {
  encrypt(input: SealInput & { readonly plaintext: Uint8Array }): Promise<Uint8Array>;
  /** Rejects with BackupError "wrong-passphrase" when GCM authentication fails. */
  decrypt(input: SealInput & { readonly ciphertext: Uint8Array }): Promise<Uint8Array>;
}

/** Cryptographically secure random bytes (salt, nonce). */
export type RandomBytes = (length: number) => Uint8Array;

/** The whole user dataset in and out of the database. */
export interface BackupDataStore {
  /** A consistent snapshot of every user table. */
  exportData(): Promise<BackupData>;
  /** Replaces everything with `data` in ONE transaction: all of it lands, or nothing changes. */
  replaceAll(data: BackupData): Promise<void>;
}

/** Lets the user choose where the backup goes (Android: Storage Access Framework create-document). */
export interface BackupFileSaver {
  save(file: { readonly fileName: string; readonly bytes: Uint8Array }): Promise<"saved" | "cancelled">;
}
