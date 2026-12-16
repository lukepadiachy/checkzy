import { useId, type ReactNode } from "react";
import { cn } from "../cn";

type Props = {
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
  /** The visible label, which is also the switch's accessible name. */
  label: ReactNode;
  /** Help text under the label, read as the switch's description. */
  description?: ReactNode;
  disabled?: boolean;
  className?: string;
};

/**
 * On/off switch with its label ("Apply to all Kwikspar transactions"). A native button with
 * role="switch", so TalkBack announces "on"/"off"; the whole row is the 48 dp touch target.
 */
export function Switch({ checked, onCheckedChange, label, description, disabled = false, className }: Props) {
  const labelId = useId();
  const descriptionId = useId();
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-labelledby={labelId}
      {...(description === undefined ? {} : { "aria-describedby": descriptionId })}
      disabled={disabled}
      onClick={() => {
        onCheckedChange(!checked);
      }}
      className={cn(
        "group flex min-h-12 w-full items-center gap-3 rounded-control text-left",
        "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary",
        "disabled:cursor-not-allowed disabled:opacity-50",
        className,
      )}
    >
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span id={labelId} className="text-heading font-bold text-text">
          {label}
        </span>
        {description !== undefined && (
          <span id={descriptionId} className="text-meta text-muted">
            {description}
          </span>
        )}
      </span>
      <span
        aria-hidden="true"
        className={cn(
          "relative inline-flex h-8 w-13 shrink-0 items-center rounded-full border-2 transition-colors motion-reduce:transition-none",
          checked ? "border-primary bg-primary" : "border-muted bg-line",
        )}
      >
        <span
          className={cn(
            "absolute size-6 rounded-full shadow-sm transition-transform motion-reduce:transition-none",
            checked ? "translate-x-5.5 bg-on-primary" : "translate-x-0.5 bg-surface",
          )}
        />
      </span>
    </button>
  );
}
