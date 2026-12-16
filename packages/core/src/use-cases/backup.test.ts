import { describe, expect, it } from "vitest";
import type { BackupData } from "../domain/backup-data";
import { isBackupError, BackupError } from "../domain/backup-error";
import { parseBackupFile, PBKDF2_ITERATIONS } from "../domain/backup-file";
import type { BackupDataStore, BackupFileSaver, PassphraseCipher } from "../ports/backup";
import type { Hasher } from "../ports/hasher";
import type { SettingsRepository } from "../ports/settings-repository";
import { SETTINGS_KEYS } from "./app-settings";
import { backUp, backupFileName, createBackupFile, readBackupFile, restoreBackup } from "./backup";

const now = new Date(2026, 11, 16, 9, 30);
const clock = { now: () => now };
const PASSPHRASE = "correct horse battery staple test";

const sha256: Hasher = {
  async sha256Hex(input) {
    const bytes = typeof input === "string" ? new TextEncoder().encode(input) : new Uint8Array(input);
    const digest = await crypto.subtle.digest("SHA-256", bytes);
    return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
  },
};

// Stand-in for AES-GCM: the "tag" binds passphrase, AAD and plaintext; any change fails like GCM does.
function fakeCipher(): PassphraseCipher & { calls: { passphrase: string; iterations: number }[] } {
  const calls: { passphrase: string; iterations: number }[] = [];
  const tag = async (passphrase: string, aad: Uint8Array, body: Uint8Array) =>
    new TextEncoder().encode((await sha256.sha256Hex(`${passphrase}|${Array.from(aad).join(",")}|${Array.from(body).join(",")}`)).slice(0, 16));
  return {
    calls,
    async encrypt({ passphrase, kdf, additionalData, plaintext }) {
      calls.push({ passphrase, iterations: kdf.iterations });
      const body = plaintext.map((byte) => byte ^ 0x5a);
      const out = new Uint8Array(body.length + 16);
      out.set(body);
      out.set(await tag(passphrase, additionalData, body), body.length);
      return out;
    },
    async decrypt({ passphrase, additionalData, ciphertext }) {
      const body = ciphertext.slice(0, -16);
      const expected = await tag(passphrase, additionalData, body);
      if (expected.some((byte, index) => byte !== ciphertext[body.length + index])) {
        throw new BackupError("wrong-passphrase", "GCM authentication failed");
      }
      return body.map((byte) => byte ^ 0x5a);
    },
  };
}

const data: BackupData = {
  categories: [{ id: "groceries", label: "Groceries", sortOrder: 1 }],
  statements: [],
  transactions: [
    { id: "tx-1", statementId: null, date: "2026-12-01", description: "SAMPLE GROCER", amountCents: -5_000, balanceCents: null, categoryId: "groceries", categorySource: "rule" },
  ],
  merchantRules: [],
  subscriptionStates: [],
  settings: [
    { key: SETTINGS_KEYS.payday, value: "day:1" },
    { key: SETTINGS_KEYS.lastBackupAt, value: "2026-01-01T00:00:00.000Z" },
  ],
};

function memoryData(initial: BackupData = data): BackupDataStore & { current: BackupData; writes: number } {
  const store = {
    current: initial,
    writes: 0,
    exportData: () => Promise.resolve(store.current),
    replaceAll: (next: BackupData) => {
      store.current = next;
      store.writes += 1;
      return Promise.resolve();
    },
  };
  return store;
}

function memorySettings(): SettingsRepository & { values: Map<string, string> } {
  const values = new Map<string, string>();
  return {
    values,
    get: (key) => Promise.resolve(values.get(key) ?? null),
    set: (key, value) => {
      values.set(key, value);
      return Promise.resolve();
    },
  };
}

let counter = 0;
const randomBytes = (length: number) => new Uint8Array(length).map(() => (counter += 13) & 0xff);

function deps(overrides: { saver?: BackupFileSaver } = {}) {
  const saved: { fileName: string; bytes: Uint8Array }[] = [];
  const saver: BackupFileSaver = overrides.saver ?? {
    save: (file) => {
      saved.push(file);
      return Promise.resolve("saved");
    },
  };
  return { saved, settings: memorySettings(), data: memoryData(), cipher: fakeCipher(), hasher: sha256, randomBytes, clock, saver };
}

async function failureCode(promise: Promise<unknown>): Promise<string> {
  try {
    await promise;
  } catch (error) {
    if (isBackupError(error)) return error.code;
    throw error;
  }
  return "no error";
}

describe("backUp", () => {
  it("seals with PBKDF2 600k, saves under a dated name and records the time", async () => {
    const d = deps();
    await expect(backUp(d, PASSPHRASE, PASSPHRASE)).resolves.toBe("saved");
    expect(d.saved[0]?.fileName).toBe("checkzy-backup-2026-12-16.checkzy");
    expect(d.cipher.calls).toEqual([{ passphrase: PASSPHRASE, iterations: PBKDF2_ITERATIONS }]);
    expect(d.settings.values.get(SETTINGS_KEYS.lastBackupAt)).toBe(now.toISOString());
  });

  it("rejects a weak passphrase before exporting anything", async () => {
    const d = deps();
    expect(await failureCode(backUp(d, "short", "short"))).toBe("weak-passphrase");
    expect(d.cipher.calls).toHaveLength(0);
    expect(d.saved).toHaveLength(0);
  });

  it("records nothing when the user cancels the save dialog", async () => {
    const d = deps({ saver: { save: () => Promise.resolve("cancelled") } });
    await expect(backUp(d, PASSPHRASE, PASSPHRASE)).resolves.toBe("cancelled");
    expect(d.settings.values.has(SETTINGS_KEYS.lastBackupAt)).toBe(false);
  });

  it("uses a fresh salt and nonce every time", async () => {
    const d = deps();
    const first = parseBackupFile((await createBackupFile(d, PASSPHRASE)).bytes).header;
    const second = parseBackupFile((await createBackupFile(d, PASSPHRASE)).bytes).header;
    expect(first.kdf.salt).not.toEqual(second.kdf.salt);
    expect(first.nonce).not.toEqual(second.nonce);
  });

  it("names the file by the phone's local date", () => {
    expect(backupFileName(new Date(2026, 0, 1, 0, 5))).toBe("checkzy-backup-2026-01-01.checkzy");
  });
});

describe("readBackupFile and restoreBackup", () => {
  it("round-trips the data and leaves this phone's last-backup time out of the file", async () => {
    const d = deps();
    const { bytes } = await createBackupFile(d, PASSPHRASE);
    const payload = await readBackupFile(d, bytes, PASSPHRASE);
    expect(payload.createdAt).toBe(now.toISOString());
    expect(payload.data.transactions).toEqual(data.transactions);
    expect(payload.data.settings).toEqual([{ key: SETTINGS_KEYS.payday, value: "day:1" }]);
  });

  it("restores everything in one write and counts the file as the last backup", async () => {
    const d = deps();
    const { bytes } = await createBackupFile(d, PASSPHRASE);
    const target = memoryData({ ...data, transactions: [] });
    await expect(restoreBackup({ ...d, data: target }, bytes, PASSPHRASE)).resolves.toEqual({ transactions: 1, createdAt: now.toISOString() });
    expect(target.writes).toBe(1);
    expect(target.current.transactions).toEqual(data.transactions);
    expect(target.current.settings).toContainEqual({ key: SETTINGS_KEYS.lastBackupAt, value: now.toISOString() });
  });

  it("a wrong passphrase changes nothing", async () => {
    const d = deps();
    const { bytes } = await createBackupFile(d, PASSPHRASE);
    const target = memoryData();
    expect(await failureCode(restoreBackup({ ...d, data: target }, bytes, "wrong horse battery staple"))).toBe("wrong-passphrase");
    expect(target.writes).toBe(0);
  });

  it("a flipped byte with a stale checksum is damaged; with a recomputed checksum GCM still refuses it", async () => {
    const d = deps();
    const { bytes } = await createBackupFile(d, PASSPHRASE);
    const flipped = bytes.slice();
    flipped[50] = (flipped[50] ?? 0) ^ 1;
    const target = memoryData();
    expect(await failureCode(restoreBackup({ ...d, data: target }, flipped, PASSPHRASE))).toBe("damaged");

    const body = flipped.slice(0, -32);
    const forged = new Uint8Array(flipped.length);
    forged.set(body);
    forged.set(Uint8Array.from((await sha256.sha256Hex(body)).match(/../g) ?? [], (pair) => Number.parseInt(pair, 16)), body.length);
    expect(await failureCode(restoreBackup({ ...d, data: target }, forged, PASSPHRASE))).toBe("wrong-passphrase");
    expect(target.writes).toBe(0);
  });

  it("a truncated file is damaged and a PDF is not a backup", async () => {
    const d = deps();
    const { bytes } = await createBackupFile(d, PASSPHRASE);
    expect(await failureCode(readBackupFile(d, bytes.slice(0, 60), PASSPHRASE))).toBe("damaged");
    expect(await failureCode(readBackupFile(d, new TextEncoder().encode("%PDF-1.7"), PASSPHRASE))).toBe("not-a-backup");
  });
});
