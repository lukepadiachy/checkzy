import type { HTMLAttributes, ReactNode } from "react";
import { cn } from "../cn";

export type ChipTone = "primary" | "amber" | "danger" | "neutral";

type Props = HTMLAttributes<HTMLSpanElement> & {
  tone?: ChipTone;
  /** Decorative icon before the label. The label must carry the meaning on its own. */
  icon?: ReactNode;
};

const TONE_CLASSES: Record<ChipTone, string> = {
  primary: "bg-primary-soft text-primary",
  amber: "bg-amber-soft text-on-amber-soft",
  danger: "bg-danger-soft text-danger",
  neutral: "bg-line text-muted",
};

/** Small static label ("Recurring", "Went up R60"). Not interactive; see FilterChip for that. */
export function Chip({ tone = "primary", icon, className, children, ...rest }: Props) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-caption font-semibold",
        TONE_CLASSES[tone],
        className,
      )}
      {...rest}
    >
      {icon}
      {children}
    </span>
  );
}
