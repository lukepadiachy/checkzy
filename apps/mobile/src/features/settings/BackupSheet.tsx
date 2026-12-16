import { checkNewPassphrase, type PassphraseProblem } from "@checkzy/core";
import { BottomSheet, Button } from "@checkzy/ui";
import { useId, useState, type SubmitEvent } from "react";
import { useBackHandler } from "../../app/back-stack-context";
import { PassphraseField } from "./PassphraseField";
import { useBackUp } from "./queries";
import { PASSPHRASE_RULE, passphraseProblemText } from "./settings-text";

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** After the file is saved. */
  onSaved: () => void;
};

/** "Back up now": create a passphrase typed twice, then Android's Save to dialog. The passphrase is never stored. */
export function BackupSheet({ open, onOpenChange, onSaved }: Props) {
  useBackHandler(open, () => {
    onOpenChange(false);
  });
  return (
    <BottomSheet
      open={open}
      onOpenChange={onOpenChange}
      title="Back up your data"
      description="Your backup is locked with a passphrase only you know. We can't recover it if you forget it, so write it down somewhere safe."
    >
      {/* Remounts on every open, so a passphrase never lingers in the form. */}
      {open ? <BackupForm onSaved={onSaved} /> : null}
    </BottomSheet>
  );
}

function BackupForm({ onSaved }: { onSaved: () => void }) {
  const formId = useId();
  const backUp = useBackUp();
  const [passphrase, setPassphrase] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [problem, setProblem] = useState<PassphraseProblem | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const found = checkNewPassphrase(passphrase, confirmation);
    setProblem(found);
    setNotice(null);
    if (found !== null) return;
    backUp.mutate(
      { passphrase, confirmation },
      {
        onSuccess: (result) => {
          if (result === "cancelled") {
            setNotice("Not saved. Choose a place to save the backup to finish.");
            return;
          }
          setPassphrase("");
          setConfirmation("");
          onSaved();
        },
      },
    );
  }

  const mismatch = problem === "mismatch";
  const problemText = problem === null ? null : passphraseProblemText(problem);
  return (
    <form id={formId} onSubmit={handleSubmit} noValidate className="flex flex-col gap-4">
      <PassphraseField
        label="Backup passphrase"
        autoComplete="new-password"
        value={passphrase}
        onChange={setPassphrase}
        hint={PASSPHRASE_RULE}
        error={mismatch ? null : problemText}
      />
      <PassphraseField label="Type it again" autoComplete="new-password" value={confirmation} onChange={setConfirmation} error={mismatch ? problemText : null} />
      {backUp.isPending ? (
        <p role="status" className="text-meta text-muted">
          Encrypting your backup…
        </p>
      ) : null}
      {notice !== null ? (
        <p role="status" className="text-meta text-text">
          {notice}
        </p>
      ) : null}
      {backUp.isError ? (
        <p role="alert" className="text-meta text-danger">
          Couldn't save the backup. Try again.
        </p>
      ) : null}
      <Button type="submit" disabled={backUp.isPending}>
        Choose where to save
      </Button>
    </form>
  );
}
