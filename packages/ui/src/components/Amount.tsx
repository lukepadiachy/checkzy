import { cn } from "../cn";
import { formatRand } from "../format/format-rand";

type Props = {
  /** Integer cents, like everything in core. Negative is money going out. */
  cents: number;
  className?: string;
};

/**
 * A Rand amount: "−R342.60". Space Grotesk with tabular figures so amounts line up.
 * Money out keeps the text colour (as in the designs) and money in is teal. The sign is
 * always in the text too (U+2212), so colour is never the only cue.
 */
export function Amount({ cents, className }: Props) {
  const tone = cents > 0 ? "text-primary" : "text-text";
  return (
    <span
      data-sign={cents < 0 ? "negative" : cents > 0 ? "positive" : "zero"}
      className={cn("font-display font-bold whitespace-nowrap tabular-nums", tone, className)}
    >
      {formatRand(cents)}
    </span>
  );
}
