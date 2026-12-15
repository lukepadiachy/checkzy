import type { ReactNode } from "react";
import { cn } from "../cn";
import { BackButton } from "./BackButton";

type Props = {
  title: ReactNode;
  subtitle?: ReactNode;
  /** Shows the back affordance. The app decides what "back" means (router history). */
  onBack?: () => void;
  /** Accessible name of the back button, e.g. "Back to Transactions". */
  backLabel?: string;
  /** Trailing actions, e.g. icon buttons. */
  actions?: ReactNode;
  className?: string;
};

/** Screen title (Space Grotesk 700 26) with an optional 48 dp back button. Renders the page's h1. */
export function ScreenHeader({ title, subtitle, onBack, backLabel = "Back", actions, className }: Props) {
  return (
    <header className={cn("flex flex-col gap-1 px-4 pt-4 pb-3", className)}>
      {onBack !== undefined && <BackButton onClick={onBack} label={backLabel} />}
      <div className="flex items-start gap-3">
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <h1 className="font-display text-title font-bold break-words text-text">{title}</h1>
          {subtitle !== undefined && <p className="text-meta text-muted">{subtitle}</p>}
        </div>
        {actions !== undefined && <div className="flex shrink-0 items-center gap-2">{actions}</div>}
      </div>
    </header>
  );
}
