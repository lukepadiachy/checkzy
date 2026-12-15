import type { ButtonHTMLAttributes } from "react";
import { cn } from "../cn";

type Props = Omit<ButtonHTMLAttributes<HTMLButtonElement>, "aria-pressed"> & {
  selected: boolean;
  /** Amber "needs attention" style, e.g. "Needs a category (6)". */
  attention?: boolean;
};

/**
 * Toggle chip for filters ("Filter · on"). The visible pill is 40 dp; the button around it
 * is 48 dp tall so the touch target meets the minimum.
 */
export function FilterChip({ selected, attention = false, className, children, type = "button", ...rest }: Props) {
  const pill = selected
    ? "border-primary bg-primary text-on-primary"
    : attention
      ? "border-amber bg-amber-soft text-on-amber-soft"
      : "border-line bg-surface text-text";
  return (
    <button
      type={type}
      aria-pressed={selected}
      className={cn("group inline-flex min-h-12 shrink-0 items-center focus-visible:outline-none", className)}
      {...rest}
    >
      <span
        className={cn(
          "inline-flex min-h-10 items-center rounded-full border px-4 py-1.5 text-meta font-semibold",
          "group-focus-visible:outline-2 group-focus-visible:outline-offset-2 group-focus-visible:outline-primary",
          pill,
        )}
      >
        {children}
      </span>
    </button>
  );
}
