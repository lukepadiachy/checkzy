import { addDays, parseIsoDate, type CycleSummary } from "@checkzy/core";
import { formatRand, formatWholeRand } from "@checkzy/ui";
import { ordinal } from "../payday/payday-text";

type Props = { summary: CycleSummary };

const FULL = 100;

function daysText(days: number): string {
  return days === 1 ? "1 day to payday" : `${days} days to payday`;
}

/** The teal hero on 09 Home: safe to spend a day, days to payday, and spent of income. */
export function SafeToSpendCard({ summary }: Props) {
  const { income, spending, safeToSpend, daysToPayday } = summary;
  const paydayDay = parseIsoDate(addDays(summary.cycle.end, 1)).day;
  const isOver = safeToSpend.over.cents > 0;
  const spentPercent = income.cents <= 0 ? (spending.cents > 0 ? FULL : 0) : Math.min(FULL, (spending.cents * FULL) / income.cents);

  return (
    <section
      aria-labelledby="safe-to-spend-title"
      className="flex flex-col gap-3 rounded-card bg-linear-to-br from-brand to-brand-deep p-4 text-on-brand"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="safe-to-spend-title" className="text-meta font-semibold">
          Safe to spend
        </h2>
        <span className="rounded-full bg-on-brand px-2.5 py-1 text-caption font-bold text-brand-deep">
          {daysText(daysToPayday)}
        </span>
      </div>
      <p className="font-display font-bold">
        <span className="text-money-xl tabular-nums">{formatWholeRand(safeToSpend.perDay.cents)}</span>
        <span className="text-title">/day</span>
      </p>
      <p className="text-meta" data-testid="left-until-payday">
        {isOver ? (
          <>
            <span className="font-bold">{formatRand(safeToSpend.over.cents)} over</span>: you've spent more than came in
            this cycle
          </>
        ) : (
          `${formatRand(safeToSpend.left.cents)} left until payday on the ${ordinal(paydayDay)}`
        )}
      </p>
      <div className="flex flex-col gap-1.5">
        <div
          role="meter"
          aria-label="Spent of money in"
          aria-valuemin={0}
          aria-valuemax={FULL}
          aria-valuenow={Math.round(spentPercent)}
          aria-valuetext={`${formatRand(spending.cents)} spent of ${formatRand(income.cents)} in`}
          className="h-2 overflow-hidden rounded-full bg-on-brand/20"
        >
          <div className="h-full rounded-full bg-amber" style={{ width: `${spentPercent}%` }} />
        </div>
        <div aria-hidden="true" className="flex flex-wrap justify-between gap-x-3 text-meta font-semibold">
          <span>Spent {formatRand(spending.cents)}</span>
          <span>of {formatRand(income.cents)} in</span>
        </div>
      </div>
    </section>
  );
}
