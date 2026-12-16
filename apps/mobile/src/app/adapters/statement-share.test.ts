import type { SharedStatement } from "@checkzy/core";
import { describe, expect, it, vi } from "vitest";
import { createNativeSharedStatements, createSharedStatementCache, noSharedStatements, type NativeSharedStatement, type StatementSharePlugin } from "./statement-share";

function fakePlugin() {
  let emit: (event: NativeSharedStatement) => void = () => undefined;
  const remove = vi.fn(() => Promise.resolve());
  const release = vi.fn<StatementSharePlugin["release"]>(() => Promise.resolve());
  const plugin: StatementSharePlugin = {
    addListener: (_event, listener) => {
      emit = listener;
      return Promise.resolve({ remove });
    },
    release,
    releaseAll: () => Promise.resolve(),
  };
  return {
    plugin,
    remove,
    release,
    emit: (event: NativeSharedStatement) => {
      emit(event);
    },
  };
}

describe("shared statements from Android", () => {
  it("reads a shared PDF's app-private copy, then deletes the copy", async () => {
    const { plugin, emit, release } = fakePlugin();
    const files = { read: vi.fn(() => Promise.resolve(new Uint8Array([0x25]).buffer)) };
    const received: SharedStatement[] = [];
    await createNativeSharedStatements(plugin, files).listen((shared) => received.push(shared));

    emit({ status: "ok", id: "abc", name: "statement.pdf", sizeBytes: 1, path: "/data/cache/abc.pdf" });
    const [shared] = received;
    if (shared?.kind !== "file") throw new Error("expected a file");
    const bytes = await shared.file.readBytes();

    expect(shared.file).toMatchObject({ name: "statement.pdf", sizeBytes: 1 });
    expect(new Uint8Array(bytes)).toEqual(new Uint8Array([0x25]));
    expect(files.read).toHaveBeenCalledWith("/data/cache/abc.pdf");
    expect(release).toHaveBeenCalledWith({ id: "abc" });
  });

  it("deletes the copy even when reading it fails", async () => {
    const { plugin, emit, release } = fakePlugin();
    const files = { read: vi.fn(() => Promise.reject(new Error("gone"))) };
    const received: SharedStatement[] = [];
    await createNativeSharedStatements(plugin, files).listen((shared) => received.push(shared));

    emit({ status: "ok", id: "abc", name: "s.pdf", sizeBytes: 1, path: "/x" });
    const [shared] = received;
    if (shared?.kind !== "file") throw new Error("expected a file");

    await expect(shared.file.readBytes()).rejects.toThrow("gone");
    expect(release).toHaveBeenCalledWith({ id: "abc" });
  });

  it("passes on a file Android turned away, and stops listening on request", async () => {
    const { plugin, emit, remove } = fakePlugin();
    const received: SharedStatement[] = [];
    const stop = await createNativeSharedStatements(plugin).listen((shared) => received.push(shared));

    emit({ status: "rejected", reason: "too-large" });
    stop();

    expect(received).toEqual([{ kind: "rejected", reason: "too-large" }]);
    expect(remove).toHaveBeenCalledOnce();
  });

  it("the browser build never receives anything", async () => {
    const onShared = vi.fn();
    const stop = await noSharedStatements.listen(onShared);
    stop();
    expect(onShared).not.toHaveBeenCalled();
  });
});

describe("shared statement cache", () => {
  it("asks Android to delete every waiting copy", async () => {
    const releaseAll = vi.fn(() => Promise.resolve());
    await createSharedStatementCache({ releaseAll }).eraseAll();
    expect(releaseAll).toHaveBeenCalledOnce();
  });

  it("is a no-op in the browser", async () => {
    await expect(createSharedStatementCache().eraseAll()).resolves.toBeUndefined();
  });
});
