import type { ReactNode } from "react";
import { cn } from "../cn";

export type IconTileTone = "primary" | "amber" | "danger" | "neutral";

type Props = {
  /** An icon, or merchant initials such as "Nf". Decorative: the row title names the thing. */
  children: ReactNode;
  tone?: IconTileTone;
  className?: string;
};

const TONE_CLASSES: Record<IconTileTone, string> = {
  primary: "bg-primary-soft text-primary",
  amber: "bg-amber-soft text-on-amber-soft",
  danger: "bg-danger-soft text-danger",
  neutral: "bg-line text-muted",
};

/** 40 dp rounded tile that leads list rows (category icon or merchant initials). */
export function IconTile({ children, tone = "primary", className }: Props) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "inline-flex size-10 shrink-0 items-center justify-center rounded-tile font-display text-meta font-bold [&>svg]:size-5",
        TONE_CLASSES[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}
