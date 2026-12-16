import type { BackupFileSaver } from "@checkzy/core";
import { Capacitor, registerPlugin } from "@capacitor/core";

/** The in-app Android plugin (BackupFilePlugin.java): Storage Access Framework "create document". */
export interface BackupFilePlugin {
  save(options: { fileName: string; data: string }): Promise<{ saved: boolean }>;
}

// Chunked so String.fromCharCode never receives more arguments than the engine allows.
const CHUNK = 0x8000;

/** Base64 without Uint8Array.toBase64, which older Android WebViews lack. */
export function toBase64(bytes: Uint8Array): string {
  let binary = "";
  for (let start = 0; start < bytes.length; start += CHUNK) {
    binary += String.fromCharCode(...bytes.subarray(start, start + CHUNK));
  }
  return btoa(binary);
}

export function createNativeBackupFileSaver(plugin: BackupFilePlugin): BackupFileSaver {
  return {
    async save({ fileName, bytes }) {
      const { saved } = await plugin.save({ fileName, data: toBase64(bytes) });
      return saved ? "saved" : "cancelled";
    },
  };
}

/** Dev server only: the browser's own download (it cannot report a cancel). */
export function createBrowserBackupFileSaver(getDocument: () => Document = () => document): BackupFileSaver {
  return {
    save({ fileName, bytes }) {
      const doc = getDocument();
      const url = URL.createObjectURL(new Blob([new Uint8Array(bytes)], { type: "application/octet-stream" }));
      const link = doc.createElement("a");
      link.href = url;
      link.download = fileName;
      link.click();
      URL.revokeObjectURL(url);
      return Promise.resolve("saved");
    },
  };
}

export function createBackupFileSaver(): BackupFileSaver {
  if (!Capacitor.isNativePlatform()) return createBrowserBackupFileSaver();
  return createNativeBackupFileSaver(registerPlugin<BackupFilePlugin>("BackupFile"));
}
