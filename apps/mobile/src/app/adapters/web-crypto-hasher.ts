import type { Hasher } from "@checkzy/core";

const encoder = new TextEncoder();

/** SHA-256 through WebCrypto (the WebView on the phone; Node 22 in tests). Nothing leaves the device. */
export const webCryptoHasher: Hasher = {
  async sha256Hex(input) {
    // A copy into a plain ArrayBuffer: digest() rejects views onto shared or detached buffers.
    const bytes = typeof input === "string" ? encoder.encode(input) : new Uint8Array(input);
    const digest = await crypto.subtle.digest("SHA-256", bytes);
    return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
  },
};
