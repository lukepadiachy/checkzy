import { BackupError, type KdfParams, type PassphraseCipher, type RandomBytes } from "@checkzy/core";

const encoder = new TextEncoder();
const AES_KEY_BITS = 256;
const GCM_TAG_BITS = 128;

// A copy into a plain ArrayBuffer: WebCrypto rejects views onto shared or detached buffers.
function buffer(bytes: Uint8Array): Uint8Array<ArrayBuffer> {
  return new Uint8Array(bytes);
}

/** PBKDF2-HMAC-SHA256 to a non-extractable AES-256-GCM key; NFC first, so the same passphrase typed on another keyboard still works. */
async function deriveKey(passphrase: string, kdf: KdfParams, usage: KeyUsage): Promise<CryptoKey> {
  const secret = encoder.encode(passphrase.normalize("NFC"));
  try {
    const material = await crypto.subtle.importKey("raw", secret, "PBKDF2", false, ["deriveKey"]);
    return await crypto.subtle.deriveKey(
      { name: "PBKDF2", hash: "SHA-256", salt: buffer(kdf.salt), iterations: kdf.iterations },
      material,
      { name: "AES-GCM", length: AES_KEY_BITS },
      false,
      [usage],
    );
  } finally {
    secret.fill(0);
  }
}

// By name, not instanceof: the DOMException may come from another realm (Node's crypto under jsdom tests).
function isOperationError(error: unknown): boolean {
  return typeof error === "object" && error !== null && "name" in error && error.name === "OperationError";
}

/** WebCrypto (the WebView's native BoringSSL on the phone, Node 22 in tests): off the JS thread, no dependency. */
export const webCryptoCipher: PassphraseCipher = {
  async encrypt({ passphrase, kdf, nonce, additionalData, plaintext }) {
    const key = await deriveKey(passphrase, kdf, "encrypt");
    const params = { name: "AES-GCM", iv: buffer(nonce), additionalData: buffer(additionalData), tagLength: GCM_TAG_BITS };
    return new Uint8Array(await crypto.subtle.encrypt(params, key, buffer(plaintext)));
  },

  async decrypt({ passphrase, kdf, nonce, additionalData, ciphertext }) {
    const key = await deriveKey(passphrase, kdf, "decrypt");
    const params = { name: "AES-GCM", iv: buffer(nonce), additionalData: buffer(additionalData), tagLength: GCM_TAG_BITS };
    try {
      return new Uint8Array(await crypto.subtle.decrypt(params, key, buffer(ciphertext)));
    } catch (error) {
      // GCM tag mismatch is an OperationError; the file's checksum already passed, so the passphrase is wrong.
      if (isOperationError(error)) {
        throw new BackupError("wrong-passphrase", "Backup authentication failed");
      }
      throw error;
    }
  },
};

export const webCryptoRandomBytes: RandomBytes = (length) => crypto.getRandomValues(new Uint8Array(length));
