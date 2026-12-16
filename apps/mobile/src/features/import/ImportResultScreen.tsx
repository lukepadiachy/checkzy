import type { ImportSummary, RecurringSummary } from "@checkzy/core";
import { Button, Card, CheckIcon, ChevronRightIcon, formatDateRange, formatRand, RecurringIcon, WarningIcon } from "@checkzy/ui";
import { Link } from "@tanstack/react-router";
import { NEEDS_CATEGORY } from "../transactions/transactions-search";
import { countTransactions, formatPercent, recurringNews } from "./format";

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <Card className="flex flex-col gap-0.5 px-4 py-3.5">
      <span className="text-meta text-muted">{label}</span>
      <span className="font-display text-heading font-bold tabular-nums">{value}</span>
    </Card>
  );
}

/** The amber "We found N debit orders and subscriptions" card on 07. */
function RecurringCard({ summary, onSee }: { summary: RecurringSummary; onSee: () => void }) {
  const count = summary.count === 1 ? "1 debit order or subscription" : `${String(summary.count)} debit orders and subscriptions`;
  return (
    <Card tone="callout" role="region" aria-labelledby="recurring-found-title" className="flex flex-col gap-2 p-4">
      <h2 id="recurring-found-title" className="flex items-center gap-2 text-meta font-bold text-on-amber-soft">
        <RecurringIcon aria-hidden="true" className="size-4 shrink-0" />
        We found {count}
      </h2>
      <p className="font-display text-title font-bold tabular-nums">
        {formatRand(summary.monthlyTotal.cents)}
        <span className="font-sans text-body font-normal">/month</span>
      </p>
      <p className="text-meta text-on-amber-soft">
        That's {formatRand(summary.yearlyTotal.cents)} a year.{recurringNews(summary)}
      </p>
      <Button variant="highlight" onClick={onSee} className="mt-1">
        See them
        <ChevronRightIcon aria-hidden="true" className="size-5" />
      </Button>
    </Card>
  );
}

/** 07 Import result, with the debit-order card when anything recurring is active. */
export function ImportResultScreen({
  summary,
  onDone,
  onSeeSubscriptions,
}: {
  summary: ImportSummary;
  onDone: () => void;
  onSeeSubscriptions: () => void;
}) {
  const { statement } = summary;
  const needsCategory = summary.transactionCount - summary.categorisedCount;
  return (
    <div className="flex flex-1 flex-col gap-4 px-4 pt-14">
      <div className="flex flex-col items-center gap-2.5 text-center">
        <span aria-hidden="true" className="inline-flex size-16 items-center justify-center rounded-full bg-primary text-on-primary">
          <CheckIcon className="size-8" strokeWidth={3} />
        </span>
        <h1 className="mt-1 font-display text-title font-bold">Sharp, all imported.</h1>
        <p className="text-body text-muted">
          {countTransactions(summary.transactionCount)} · {formatDateRange(statement.periodStart, statement.periodEnd)} · {summary.bankName}
        </p>
      </div>

      {summary.recurring !== null && <RecurringCard summary={summary.recurring} onSee={onSeeSubscriptions} />}

      <div className="mt-2 grid grid-cols-2 gap-2.5">
        <Stat label="Money in" value={formatRand(summary.moneyIn.cents)} />
        <Stat label="Money out" value={formatRand(summary.moneyOut.cents)} />
        <Stat label={`${summary.bankName} fees`} value={formatRand(summary.fees.cents)} />
        <Stat label="Auto-categorised" value={formatPercent(summary.categorisedCount, summary.transactionCount)} />
      </div>

      {needsCategory > 0 && (
        <Card className="p-0">
          <Link
            to="/transactions"
            search={{ filter: NEEDS_CATEGORY }}
            className="flex min-h-12 items-center gap-3 rounded-card px-4 py-3.5 focus-visible:outline-2 focus-visible:outline-primary"
          >
            <WarningIcon aria-hidden="true" className="size-5 shrink-0 text-on-amber-soft" />
            <span className="flex-1 text-meta">
              <strong className="font-bold">
                {countTransactions(needsCategory)} {needsCategory === 1 ? "needs" : "need"} a category.
              </strong> A quick check
              makes next month smarter.
            </span>
            <ChevronRightIcon aria-hidden="true" className="size-5 shrink-0 text-muted" />
          </Link>
        </Card>
      )}

      <div className="mt-auto pt-6 pb-8">
        <Button onClick={onDone}>Go to Home</Button>
      </div>
    </div>
  );
}
