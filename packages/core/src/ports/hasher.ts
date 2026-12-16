/** SHA-256 (WebCrypto on the phone). Text is hashed as UTF-8. */
export interface Hasher {
  sha256Hex(input: Uint8Array | string): Promise<string>;
}
