import { describe, expect, it, vi } from "vitest";
import { createNativeBackupFileSaver, toBase64 } from "./backup-file-saver";

describe("backup file saver (Android)", () => {
  it("sends the bytes as base64 with the suggested name", async () => {
    const save = vi.fn(() => Promise.resolve({ saved: true }));
    const result = await createNativeBackupFileSaver({ save }).save({ fileName: "checkzy-backup-2026-12-16.checkzy", bytes: Uint8Array.from([1, 2, 255]) });
    expect(result).toBe("saved");
    expect(save).toHaveBeenCalledWith({ fileName: "checkzy-backup-2026-12-16.checkzy", data: "AQL/" });
  });

  it("reports a closed save dialog as cancelled", async () => {
    const saver = createNativeBackupFileSaver({ save: () => Promise.resolve({ saved: false }) });
    await expect(saver.save({ fileName: "a.checkzy", bytes: new Uint8Array(1) })).resolves.toBe("cancelled");
  });

  it("encodes large files in chunks, the same as Node's base64", () => {
    const bytes = Uint8Array.from({ length: 100_003 }, (_, index) => (index * 31) & 0xff);
    expect(toBase64(bytes)).toBe(Buffer.from(bytes).toString("base64"));
  });
});
