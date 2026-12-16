import { isBackupError, NONCE_BYTES, PBKDF2_ITERATIONS, SALT_BYTES, type KdfParams } from "@checkzy/core";
import { describe, expect, it } from "vitest";
import { webCryptoCipher, webCryptoRandomBytes } from "./web-crypto-cipher";

const kdf: KdfParams = { algorithm: "pbkdf2-sha256", iterations: PBKDF2_ITERATIONS, salt: webCryptoRandomBytes(SALT_BYTES) };
const nonce = webCryptoRandomBytes(NONCE_BYTES);
const additionalData = new TextEncoder().encode("header");
const plaintext = new TextEncoder().encode('{"hello":"world"}');
const PASSPHRASE = "correct horse battery staple test";

async function failure(promise: Promise<unknown>): Promise<string> {
  try {
    await promise;
  } catch (error) {
    return isBackupError(error) ? error.code : String(error);
  }
  return "no error";
}

describe("WebCrypto PBKDF2 + AES-256-GCM", () => {
  it("round-trips with the right passphrase; the ciphertext carries a 16-byte tag", async () => {
    const ciphertext = await webCryptoCipher.encrypt({ passphrase: PASSPHRASE, kdf, nonce, additionalData, plaintext });
    expect(ciphertext.length).toBe(plaintext.length + 16);
    const opened = await webCryptoCipher.decrypt({ passphrase: PASSPHRASE, kdf, nonce, additionalData, ciphertext });
    expect(new TextDecoder().decode(opened)).toBe('{"hello":"world"}');
  });

  it("refuses a wrong passphrase, a changed header (AAD) and a flipped ciphertext bit", async () => {
    const ciphertext = await webCryptoCipher.encrypt({ passphrase: PASSPHRASE, kdf, nonce, additionalData, plaintext });
    expect(await failure(webCryptoCipher.decrypt({ passphrase: "wrong horse battery staple", kdf, nonce, additionalData, ciphertext }))).toBe("wrong-passphrase");
    expect(await failure(webCryptoCipher.decrypt({ passphrase: PASSPHRASE, kdf, nonce, additionalData: new TextEncoder().encode("Header"), ciphertext }))).toBe(
      "wrong-passphrase",
    );
    const flipped = ciphertext.slice();
    flipped[0] = (flipped[0] ?? 0) ^ 1;
    expect(await failure(webCryptoCipher.decrypt({ passphrase: PASSPHRASE, kdf, nonce, additionalData, ciphertext: flipped }))).toBe("wrong-passphrase");
  });

  it("treats the same passphrase in composed and decomposed Unicode as the same", async () => {
    const composed = "café café café";
    const decomposed = composed.normalize("NFD");
    const ciphertext = await webCryptoCipher.encrypt({ passphrase: composed, kdf, nonce, additionalData, plaintext });
    const opened = await webCryptoCipher.decrypt({ passphrase: decomposed, kdf, nonce, additionalData, ciphertext });
    expect(Array.from(opened)).toEqual(Array.from(plaintext));
  });

  it("gives fresh random bytes every call", () => {
    expect(webCryptoRandomBytes(16)).not.toEqual(webCryptoRandomBytes(16));
  });
});
