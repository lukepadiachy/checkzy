import { describe, expect, it, vi } from "vitest";
import { ensureEncryptionSecret, SECRET_BYTES, toRawKeyPassphrase, type EncryptionSecretStore } from "./encryption-secret";

/** Stands in for the Keystore-backed plugin store. */
function fakeSecureStore(initial: string | null = null) {
  let stored = initial;
  const store = {
    isStored: vi.fn(() => Promise.resolve(stored !== null)),
    store: vi.fn((passphrase: string) => {
      if (stored !== null) return Promise.reject(new Error("a passphrase has already been set"));
      stored = passphrase;
      return Promise.resolve();
    }),
  } satisfies EncryptionSecretStore;
  return { store, stored: () => stored };
}

const sequentialBytes = (length: number) => Uint8Array.from({ length }, (_, index) => index);

describe("ensureEncryptionSecret", () => {
  it("on first run generates a 256-bit key and stores it as a SQLCipher raw key", async () => {
    const { store, stored } = fakeSecureStore();
    const randomBytes = vi.fn(sequentialBytes);

    await expect(ensureEncryptionSecret(store, randomBytes)).resolves.toBe("generated");

    expect(randomBytes).toHaveBeenCalledWith(SECRET_BYTES);
    expect(store.store).toHaveBeenCalledOnce();
    expect(stored()).toBe("x'000102030405060708090a0b0c0d0e0f101112131415161718191a1b1c1d1e1f'");
  });

  it("on later runs reuses the stored key and does not generate a new one", async () => {
    const { store, stored } = fakeSecureStore("x'existing'");
    const randomBytes = vi.fn(sequentialBytes);

    await expect(ensureEncryptionSecret(store, randomBytes)).resolves.toBe("existing");

    expect(randomBytes).not.toHaveBeenCalled();
    expect(store.store).not.toHaveBeenCalled();
    expect(stored()).toBe("x'existing'");
  });

  it("keeps the same key across many starts", async () => {
    const { store, stored } = fakeSecureStore();
    await ensureEncryptionSecret(store);
    const first = stored();

    await ensureEncryptionSecret(store);
    await ensureEncryptionSecret(store);

    expect(stored()).toBe(first);
    expect(store.store).toHaveBeenCalledOnce();
  });

  it("uses the platform's secure random source by default (no two installs share a key)", async () => {
    const a = fakeSecureStore();
    const b = fakeSecureStore();

    await ensureEncryptionSecret(a.store);
    await ensureEncryptionSecret(b.store);

    expect(a.stored()).toMatch(/^x'[0-9a-f]{64}'$/);
    expect(a.stored()).not.toBe(b.stored());
  });

  it("refuses a short random buffer rather than storing a weak key", async () => {
    const { store } = fakeSecureStore();

    await expect(ensureEncryptionSecret(store, () => new Uint8Array(16))).rejects.toThrow(/32 random bytes/);
    expect(store.store).not.toHaveBeenCalled();
  });

  it("wipes the key bytes from memory after handing them over", async () => {
    const { store } = fakeSecureStore();
    const bytes = sequentialBytes(SECRET_BYTES);

    await ensureEncryptionSecret(store, () => bytes);

    expect(bytes.every((byte) => byte === 0)).toBe(true);
  });

  it("never logs the key", async () => {
    const spies = (["log", "info", "warn", "error", "debug"] as const).map((level) =>
      vi.spyOn(console, level).mockImplementation(() => undefined),
    );

    await ensureEncryptionSecret(fakeSecureStore().store);

    for (const spy of spies) expect(spy).not.toHaveBeenCalled();
  });
});

describe("toRawKeyPassphrase", () => {
  it("formats bytes as x'<lowercase hex>'", () => {
    expect(toRawKeyPassphrase(Uint8Array.from([0, 15, 255]))).toBe("x'000fff'");
  });
});
