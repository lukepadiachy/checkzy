import { cn } from "@checkzy/ui";
import { useId, useState } from "react";

type Props = {
  label: string;
  value: string;
  onChange: (value: string) => void;
  autoComplete: "new-password" | "current-password";
  hint?: string;
  error?: string | null;
};

/** A labelled password input with Show/Hide; hint and error are announced with the field. */
export function PassphraseField({ label, value, onChange, autoComplete, hint, error = null }: Props) {
  const id = useId();
  const [visible, setVisible] = useState(false);
  const hintId = `${id}-hint`;
  const errorId = `${id}-error`;
  const describedBy = [hint === undefined ? null : hintId, error === null ? null : errorId].filter((part) => part !== null).join(" ");
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-meta font-semibold text-text">
        {label}
      </label>
      <div
        className={cn(
          "flex min-h-12 items-center rounded-control border bg-surface",
          "has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-primary",
          error === null ? "border-line" : "border-danger",
        )}
      >
        <input
          id={id}
          type={visible ? "text" : "password"}
          value={value}
          onChange={(event) => {
            onChange(event.target.value);
          }}
          autoComplete={autoComplete}
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          aria-invalid={error !== null}
          aria-describedby={describedBy === "" ? undefined : describedBy}
          className="min-w-0 flex-1 bg-transparent px-4 py-3 text-body text-text outline-none"
        />
        <button
          type="button"
          aria-pressed={visible}
          aria-label={visible ? `Hide ${label.toLowerCase()}` : `Show ${label.toLowerCase()}`}
          onClick={() => {
            setVisible((shown) => !shown);
          }}
          className="min-h-12 min-w-12 shrink-0 px-3 text-meta font-bold text-primary focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary"
        >
          {visible ? "Hide" : "Show"}
        </button>
      </div>
      {hint !== undefined ? (
        <p id={hintId} className="text-meta text-muted">
          {hint}
        </p>
      ) : null}
      {error !== null ? (
        <p id={errorId} role="alert" className="text-meta text-danger">
          {error}
        </p>
      ) : null}
    </div>
  );
}
