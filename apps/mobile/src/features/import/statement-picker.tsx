import type { PickedStatementFile } from "@checkzy/core";
import { useMutation, useMutationState } from "@tanstack/react-query";
import { useRef, type ChangeEvent, type ReactElement } from "react";
import { useContainer } from "../../app/container-context";

/** PDFs only: the system picker greys out everything else. */
export const PDF_MIME_TYPE = "application/pdf";

const importStatementKey = ["import-statement"] as const;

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

/** Hands a picked statement to the StatementImporter port (a stub until CHE-6). */
export function useImportStatement() {
  const { statementImporter } = useContainer();
  return useMutation({
    mutationKey: importStatementKey,
    mutationFn: (file: File) => statementImporter.importStatement(toPickedStatementFile(file)),
  });
}

/** Whether a statement was handed over this session (from onboarding or Home). */
export function useHasReceivedStatement(): boolean {
  return useMutationState({ filters: { mutationKey: importStatementKey, status: "success" } }).length > 0;
}
