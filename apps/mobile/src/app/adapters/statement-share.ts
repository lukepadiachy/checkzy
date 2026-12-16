import type { DataEraser, SharedStatement, SharedStatementSource } from "@checkzy/core";
import { Capacitor, registerPlugin, type PluginListenerHandle } from "@capacitor/core";

/** What the native StatementShare plugin (MainActivity) sends for each PDF shared or opened into the app. */
export type NativeSharedStatement =
  | { readonly status: "ok"; readonly id: string; readonly name: string; readonly sizeBytes: number; readonly path: string }
  | { readonly status: "rejected"; readonly reason: "not-pdf" | "too-large" | "unreadable" };

export interface StatementSharePlugin {
  addListener(event: "statementShared", listener: (shared: NativeSharedStatement) => void): Promise<PluginListenerHandle>;
  /** Deletes the app-private copy once it has been read. */
  release(options: { id: string }): Promise<void>;
  /** Deletes every app-private copy still waiting (Delete all data). */
  releaseAll(): Promise<void>;
}

export interface FileReader {
  /** Reads an app-private file the WebView may load (Capacitor's file URL), as bytes. */
  read(path: string): Promise<ArrayBuffer>;
}

const capacitorFileReader: FileReader = {
  async read(path) {
    const response = await fetch(Capacitor.convertFileSrc(path));
    if (!response.ok) throw new Error(`Could not read the shared file (${String(response.status)})`);
    return response.arrayBuffer();
  },
};

/** Maps native events to the core port; the copy is deleted right after it is read. */
export function createNativeSharedStatements(plugin: StatementSharePlugin, files: FileReader = capacitorFileReader): SharedStatementSource {
  const toShared = (event: NativeSharedStatement): SharedStatement => {
    if (event.status === "rejected") return { kind: "rejected", reason: event.reason };
    return {
      kind: "file",
      file: {
        name: event.name,
        sizeBytes: event.sizeBytes,
        readBytes: () => files.read(event.path).finally(() => plugin.release({ id: event.id }).catch(() => undefined)),
      },
    };
  };
  return {
    async listen(onShared) {
      const handle = await plugin.addListener("statementShared", (event) => {
        onShared(toShared(event));
      });
      return () => {
        void handle.remove();
      };
    },
  };
}

/** The browser has no share target: nothing ever arrives. */
export const noSharedStatements: SharedStatementSource = {
  listen: () => Promise.resolve(() => undefined),
};

export function createSharedStatements(): SharedStatementSource {
  if (!Capacitor.isNativePlatform()) return noSharedStatements;
  return createNativeSharedStatements(registerPlugin<StatementSharePlugin>("StatementShare"));
}

/** The app-private copies of shared PDFs, as part of "Delete all data"; the browser keeps none. */
export function createSharedStatementCache(plugin?: Pick<StatementSharePlugin, "releaseAll">): DataEraser {
  if (plugin === undefined && !Capacitor.isNativePlatform()) return { eraseAll: () => Promise.resolve() };
  const native = plugin ?? registerPlugin<StatementSharePlugin>("StatementShare");
  return { eraseAll: () => native.releaseAll() };
}
