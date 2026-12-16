import { describe, expect, it } from "vitest";
import { webCryptoHasher } from "./web-crypto-hasher";

describe("WebCrypto hasher", () => {
  it("hashes text as UTF-8 SHA-256", async () => {
    expect(await webCryptoHasher.sha256Hex("abc")).toBe("ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad");
  });

  it("hashes bytes the same way", async () => {
    expect(await webCryptoHasher.sha256Hex(new Uint8Array([0x61, 0x62, 0x63]))).toBe(await webCryptoHasher.sha256Hex("abc"));
  });
});
