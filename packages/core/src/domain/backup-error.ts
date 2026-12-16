/** Why a backup or restore stopped; `message` is for developers and never holds a passphrase, key or data. */
export type BackupErrorCode =
  /** The file does not start with the Checkzy backup signature. */
  | "not-a-backup"
  /** The file is a Checkzy backup but cut short, altered or otherwise unreadable. */
  | "damaged"
  /** AES-GCM authentication failed on an intact file: the passphrase is wrong. */
  | "wrong-passphrase"
  /** Made by a newer Checkzy (envelope or data version this build does not know). */
  | "newer-version"
  /** The new passphrase does not meet the rule (see passphrase.ts). */
  | "weak-passphrase";

export class BackupError extends Error {
  override readonly name = "BackupError";

  constructor(
    readonly code: BackupErrorCode,
    message: string,
  ) {
    super(message);
  }
}

export function isBackupError(error: unknown): error is BackupError {
  return error instanceof BackupError;
}
