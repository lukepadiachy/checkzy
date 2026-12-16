import { Button, LockIcon } from "@checkzy/ui";
import { useId, useState, type SyntheticEvent } from "react";
import { FlowHeader } from "./FlowHeader";

type Props = {
  wrongPassword: boolean;
  onUnlock: (password: string) => void;
  onChooseAnother: () => void;
  onBack: () => void;
};

/** 08 Password prompt. The password lives in this input's state until submitted, then is gone. */
export function PasswordScreen({ wrongPassword, onUnlock, onChooseAnother, onBack }: Props) {
  const [password, setPassword] = useState("");
  const inputId = useId();
  const errorId = useId();

  const submit = (event: SyntheticEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (password === "") return;
    onUnlock(password);
    setPassword("");
  };

  return (
    <form onSubmit={submit} className="flex flex-1 flex-col">
      <FlowHeader onBack={onBack} />
      <div className="flex flex-col gap-3.5 px-6 pt-2">
        <span aria-hidden="true" className="inline-flex size-16 items-center justify-center rounded-tile bg-primary-soft">
          <LockIcon className="size-7 text-primary" />
        </span>
        <h1 className="font-display text-title font-bold">This statement is password-protected</h1>
        <p className="text-body text-muted">
          Enter the PDF password to unlock it. It's used once, on your phone, and never saved.
        </p>
        <label htmlFor={inputId} className="mt-2 text-meta font-bold text-muted">
          PDF password
        </label>
        <input
          id={inputId}
          type="password"
          autoComplete="off"
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          value={password}
          aria-invalid={wrongPassword}
          aria-describedby={wrongPassword ? errorId : undefined}
          onChange={(event) => {
            setPassword(event.target.value);
          }}
          className="min-h-13 w-full rounded-control border-2 border-primary bg-surface px-4 text-body text-text focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary aria-invalid:border-danger"
        />
        {wrongPassword && (
          <p id={errorId} role="alert" className="text-meta font-semibold text-danger">
            That password didn't work. Check it and try again.
          </p>
        )}
      </div>
      <div className="mt-auto flex flex-col gap-3 px-6 pt-8 pb-8">
        <Button type="submit" disabled={password === ""}>
          Unlock and import
        </Button>
        <Button variant="text" onClick={onChooseAnother}>
          Choose a different file
        </Button>
      </div>
    </form>
  );
}
