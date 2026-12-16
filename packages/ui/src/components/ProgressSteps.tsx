import { Check } from "lucide-react";
import { cn } from "../cn";

export type StepStatus = "done" | "current" | "upcoming";

export type Step = {
  readonly id: string;
  readonly label: string;
  readonly status: StepStatus;
  /** A second line, e.g. "3 pages · Capitec layout found" (06 Importing). */
  readonly detail?: string;
};

const STATUS_TEXT: Record<StepStatus, string> = {
  done: "done",
  current: "in progress",
  upcoming: "up next",
};

/** Vertical progress steps (tokens board, used by 06 Importing). Status is in text, not just the icon. */
export function ProgressSteps({ steps, className }: { steps: readonly Step[]; className?: string }) {
  return (
    <ol className={cn("flex flex-col gap-4", className)}>
      {steps.map((step) => (
        <li
          key={step.id}
          aria-current={step.status === "current" ? "step" : undefined}
          className="flex items-center gap-3"
        >
          <StepMarker status={step.status} />
          <span className="flex flex-col">
            <span className={cn("text-body", step.status === "upcoming" ? "text-muted" : "font-semibold text-text")}>
              {step.label}
              <span className="sr-only">, {STATUS_TEXT[step.status]}</span>
            </span>
            {step.detail !== undefined && <span className="text-meta text-muted">{step.detail}</span>}
          </span>
        </li>
      ))}
    </ol>
  );
}

function StepMarker({ status }: { status: StepStatus }) {
  const base = "inline-flex size-7 shrink-0 items-center justify-center rounded-full";
  switch (status) {
    case "done":
      return (
        <span aria-hidden="true" className={cn(base, "bg-primary text-on-primary")}>
          <Check className="size-4" strokeWidth={3} />
        </span>
      );
    case "current":
      return (
        <span aria-hidden="true" className={cn(base, "border-2 border-primary")}>
          <span className="size-2.5 rounded-full bg-primary" />
        </span>
      );
    case "upcoming":
      return <span aria-hidden="true" className={cn(base, "border-2 border-line")} />;
    default: {
      const unhandled: never = status;
      throw new Error(`Unhandled step status: ${String(unhandled)}`);
    }
  }
}
