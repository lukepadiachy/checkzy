import { isBackupError } from "@checkzy/core";
import { BottomSheet, Button } from "@checkzy/ui";
import { useState, type SubmitEvent } from "react";
import { useBackHandler } from "../../app/back-stack-context";
import { PassphraseField } from "./PassphraseField";
import { useRestoreBackup } from "./queries";
import { restoreErrorText } from "./settings-text";

/** Same ceiling as the Android plugin's save; anything bigger is not one of ours. */
export const MAX_BACKUP_BYTES = 64 * 1024 * 1024;

type Props = {
  /** The file picked with Restore; the sheet is open while there is one. */
  file: File | null;
  onClose: () => void;
  onRestored: () => void;
};

/** Restore: the passphrase for the picked file. Nothing changes unless every check passes. */
export function RestoreSheet({ file, onClose, onRestored }: Props) {
  const open = file !== null;
  useBackHandler(open, onClose);
  return (
    <BottomSheet
      open={open}
      onOpenChange={(next) => {
        if (!next) onClose();
      }}
      title="Restore a backup"
      description={file === null ? undefined : `From ${file.name}. This replaces everything on this phone with the backup.`}
    >
      {file === null ? null : <RestoreForm file={file} onRestored={onRestored} />}
    </BottomSheet>
  );
}

function RestoreForm({ file, onRestored }: { file: File; onRestored: () => void }) {
  const restore = useRestoreBackup();
  const [passphrase, setPassphrase] = useState("");
  const [tooLarge, setTooLarge] = useState(false);

  async function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    if (file.size > MAX_BACKUP_BYTES) {
      setTooLarge(true);
      return;
    }
    const bytes = new Uint8Array(await file.arrayBuffer());
    restore.mutate(
      { file: bytes, passphrase },
      {
        onSuccess: () => {
          setPassphrase("");
          onRestored();
        },
      },
    );
  }

  const error = tooLarge
    ? restoreErrorText("not-a-backup")
    : restore.isError
      ? restoreErrorText(isBackupError(restore.error) ? restore.error.code : null)
      : null;
  return (
    <form onSubmit={(event) => void handleSubmit(event)} noValidate className="flex flex-col gap-4">
      <PassphraseField label="Backup passphrase" autoComplete="current-password" value={passphrase} onChange={setPassphrase} error={error} />
      {restore.isPending ? (
        <p role="status" className="text-meta text-muted">
          Checking and restoring…
        </p>
      ) : null}
      <Button type="submit" disabled={restore.isPending || passphrase.length === 0}>
        Restore
      </Button>
    </form>
  );
}
