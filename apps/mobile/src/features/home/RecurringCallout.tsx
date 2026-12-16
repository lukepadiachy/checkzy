import type { RecurringSummary } from "@checkzy/core";
import { ChevronRightIcon, formatRand, IconTile, RecurringIcon } from "@checkzy/ui";
import { Link } from "@tanstack/react-router";
import { recurringFlags } from "./home-text";

/** The amber "found something" callout on 09 Home; the whole card opens the Subscriptions tab. */
export function RecurringCallout({ summary }: { summary: RecurringSummary }) {
  const flags = recurringFlags(summary);
  return (
    <Link
      to="/subscriptions"
      className="flex min-h-16 items-center gap-3 rounded-card border border-amber bg-amber-soft p-4 text-text focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
    >
      <IconTile tone="amber">
        <RecurringIcon />
      </IconTile>
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="text-heading font-bold text-on-amber-soft">
          {formatRand(summary.monthlyTotal.cents)}/mo in debit orders
        </span>
        {flags !== "" && <span className="text-meta text-muted">{flags}</span>}
      </span>
      <ChevronRightIcon aria-hidden="true" className="size-5 shrink-0 text-on-amber-soft" />
    </Link>
  );
}
