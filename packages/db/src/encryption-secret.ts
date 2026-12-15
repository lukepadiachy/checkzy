/**
 * Where the database passphrase lives. On Android this is the SQLite plugin's secret store:
 * EncryptedSharedPreferences whose AES-256-GCM master key is held by the Android Keystore,
 * so the passphrase is never readable off the device. The app can only ask whether one is
 * stored and store one once; it never reads it back.
 */
export interface EncryptionSecretStore {
  isStored(): Promise<boolean>;
  store(passphrase: string): Promise<void>;
}

/** 256-bit key. */
export const SECRET_BYTES = 32;

export type RandomBytes = (length: number) => Uint8Array;

const cryptoRandomBytes: RandomBytes = (length) => globalThis.crypto.getRandomValues(new Uint8Array(length));

/**
 * SQLCipher raw-key syntax: x'<64 hex digits>' is used directly as the 256-bit AES key,
 * instead of being stretched with PBKDF2 like a human password. The key is already uniformly
 * random, so stretching adds nothing but a slower open on mid-range phones.
 */
export function toRawKeyPassphrase(bytes: Uint8Array): string {
  const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
  return `x'${hex}'`;
}

/**
 * First run: generates a random 256-bit key and hands it to the secure store.
 * Later runs: finds one stored and leaves it alone (generating a new one would lock the
 * existing database). Never logs or returns the key.
 */
export async function ensureEncryptionSecret(
  store: EncryptionSecretStore,
  randomBytes: RandomBytes = cryptoRandomBytes,
): Promise<"generated" | "existing"> {
  if (await store.isStored()) return "existing";

  const bytes = randomBytes(SECRET_BYTES);
  if (bytes.length !== SECRET_BYTES) {
    throw new Error(`Expected ${SECRET_BYTES} random bytes for the database key, got ${bytes.length}`);
  }
  try {
    await store.store(toRawKeyPassphrase(bytes));
  } finally {
    bytes.fill(0);
  }
  return "generated";
}
