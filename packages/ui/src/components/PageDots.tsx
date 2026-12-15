import { cn } from "../cn";

type Props = {
  count: number;
  /** Zero-based index of the current page. */
  current: number;
  /** "on-brand" for the brand-teal Welcome screen, "default" elsewhere. */
  tone?: "default" | "on-brand";
  className?: string;
};

/**
 * Onboarding page indicator (01 to 04): the current page is a wide pill, the rest are dots.
 * Read out as "Step 2 of 4"; the dots themselves are decorative.
 */
export function PageDots({ count, current, tone = "default", className }: Props) {
  const active = tone === "on-brand" ? "bg-on-brand" : "bg-primary";
  const inactive = tone === "on-brand" ? "bg-on-brand/40" : "bg-primary/30";
  return (
    <div className={cn("flex items-center justify-center gap-1.5", className)}>
      <span className="sr-only">
        Step {current + 1} of {count}
      </span>
      {Array.from({ length: count }, (_, index) => (
        <span
          key={index}
          aria-hidden="true"
          data-current={index === current ? "true" : undefined}
          className={cn("h-2 rounded-full", index === current ? cn("w-6", active) : cn("w-2", inactive))}
        />
      ))}
    </div>
  );
}
