import { describe, expect, it, vi } from "vitest";
import { openCapacitorSqlite, type SqliteConnectionApi, type SqliteDbApi } from "./capacitor-driver";

function fakePlugin({ secretStored = false, connectionExists = false } = {}) {
  const calls: string[] = [];
  let stored = secretStored;
  const db = {
    isDBOpen: vi.fn(() => Promise.resolve({ result: false })),
    open: vi.fn(() => {
      calls.push("open");
      return Promise.resolve();
    }),
    execute: vi.fn(() => Promise.resolve({})),
    query: vi.fn(() => Promise.resolve({ values: [{ id: "t1", amount_cents: -100 }] })),
    run: vi.fn(() => Promise.resolve({})),
    executeSet: vi.fn(() => Promise.resolve({})),
  };
  const sqlite = {
    isSecretStored: vi.fn(() => Promise.resolve({ result: stored })),
    setEncryptionSecret: vi.fn(() => {
      calls.push("setEncryptionSecret");
      stored = true;
      return Promise.resolve();
    }),
    checkConnectionsConsistency: vi.fn(() => Promise.resolve({ result: connectionExists })),
    isConnection: vi.fn(() => Promise.resolve({ result: connectionExists })),
    retrieveConnection: vi.fn(() => Promise.resolve(db as unknown as never)),
    createConnection: vi.fn(() => {
      calls.push("createConnection");
      return Promise.resolve(db as unknown as never);
    }),
    saveToStore: vi.fn(() => Promise.resolve()),
  };
  return { sqlite: sqlite as typeof sqlite & SqliteConnectionApi, db: db as typeof db & SqliteDbApi, calls };
}

const android = { database: "checkzy", encrypted: true, persistToWebStore: false } as const;
const web = { database: "checkzy", encrypted: false, persistToWebStore: true } as const;

describe("openCapacitorSqlite on Android", () => {
  it("stores a new key before the first connection, then opens with the stored secret", async () => {
    const { sqlite, calls } = fakePlugin();

    await openCapacitorSqlite(sqlite, android);

    expect(calls).toEqual(["setEncryptionSecret", "createConnection", "open"]);
    expect(sqlite.createConnection).toHaveBeenCalledWith("checkzy", true, "secret", 1, false);
  });

  it("reuses the stored key on later starts", async () => {
    const { sqlite } = fakePlugin({ secretStored: true });

    await openCapacitorSqlite(sqlite, android);

    expect(sqlite.setEncryptionSecret).not.toHaveBeenCalled();
    expect(sqlite.createConnection).toHaveBeenCalledWith("checkzy", true, "secret", 1, false);
  });

  it("reuses a live native connection after a WebView reload", async () => {
    const { sqlite } = fakePlugin({ secretStored: true, connectionExists: true });

    await openCapacitorSqlite(sqlite, android);

    expect(sqlite.retrieveConnection).toHaveBeenCalledWith("checkzy", false);
    expect(sqlite.createConnection).not.toHaveBeenCalled();
  });

  it("turns on foreign keys and runs a batch as one transaction", async () => {
    const { sqlite, db } = fakePlugin();
    const driver = await openCapacitorSqlite(sqlite, android);

    await driver.runInTransaction([
      { sql: "INSERT INTO a VALUES (?)", params: [1] },
      { sql: "INSERT INTO a VALUES (?)", params: [null] },
    ]);

    expect(db.execute).toHaveBeenCalledWith("PRAGMA foreign_keys = ON;", false);
    expect(db.executeSet).toHaveBeenCalledWith(
      [
        { statement: "INSERT INTO a VALUES (?)", values: [1] },
        { statement: "INSERT INTO a VALUES (?)", values: [null] },
      ],
      true,
    );
    expect(sqlite.saveToStore).not.toHaveBeenCalled();
  });

  it("returns the plugin's rows as-is", async () => {
    const { sqlite } = fakePlugin();
    const driver = await openCapacitorSqlite(sqlite, android);

    expect(await driver.query({ sql: "SELECT 1", params: [] })).toEqual([{ id: "t1", amount_cents: -100 }]);
  });

  it("surfaces a plugin failure instead of hiding it", async () => {
    const { sqlite } = fakePlugin({ secretStored: true });
    sqlite.createConnection.mockRejectedValueOnce(new Error("No Passphrase stored"));

    await expect(openCapacitorSqlite(sqlite, android)).rejects.toThrow("No Passphrase stored");
  });
});

describe("openCapacitorSqlite on the web (jeep-sqlite)", () => {
  it("opens without encryption and never touches the secret store", async () => {
    const { sqlite } = fakePlugin();

    await openCapacitorSqlite(sqlite, web);

    expect(sqlite.isSecretStored).not.toHaveBeenCalled();
    expect(sqlite.createConnection).toHaveBeenCalledWith("checkzy", false, "no-encryption", 1, false);
  });

  it("writes to IndexedDB after every change", async () => {
    const { sqlite } = fakePlugin();
    const driver = await openCapacitorSqlite(sqlite, web);

    await driver.run({ sql: "DELETE FROM transactions", params: [] });
    await driver.runInTransaction([{ sql: "DELETE FROM settings", params: [] }]);

    expect(sqlite.saveToStore).toHaveBeenCalledTimes(2);
  });
});
