import type { PickedStatementFile } from "@checkzy/core";
import { useNavigate } from "@tanstack/react-router";
import { useRef, type ChangeEvent, type ReactElement } from "react";
import { useImportSession } from "./import-session-context";

/** PDFs only: the system picker greys out everything else. */
export const PDF_MIME_TYPE = "application/pdf";

export const IMPORT_PATH = "/import";

export function toPickedStatementFile(file: File): PickedStatementFile {
  return { name: file.name, sizeBytes: file.size, readBytes: () => file.arrayBuffer() };
}

/**
 * Opens the phone's file picker for a PDF. A hidden <input type="file"> needs no plugin: the
 * Capacitor WebView answers it with Android's system picker (no storage permission needed).
 * Cancelling the picker fires no change event, so the screen simply stays as it was.
 */
export function useStatementPicker(onPick: (file: File) => void): { open: () => void; input: ReactElement } {
  const inputRef = useRef<HTMLInputElement>(null);
  const handleChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    // Clear it so picking the same file again still fires a change.
    event.target.value = "";
    if (file !== undefined) onPick(file);
  };
  const input = (
    <input
      ref={inputRef}
      type="file"
      accept={PDF_MIME_TYPE}
      aria-label="Statement PDF"
      tabIndex={-1}
      hidden
      onChange={handleChange}
    />
  );
  return {
    open: () => {
      inputRef.current?.click();
    },
    input,
  };
}

/** Starts importing a statement and shows the import screens. */
export function useStartImport(): (file: PickedStatementFile, options?: { replace?: boolean }) => Promise<void> {
  const session = useImportSession();
  const navigate = useNavigate();
  return async (file, { replace = false } = {}) => {
    session.start(file);
    await navigate({ to: IMPORT_PATH, replace });
  };
}
