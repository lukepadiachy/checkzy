import type { CategorySpend, SpendingBreakdown } from "@checkzy/core";
import { Card, cn, formatWholeRand, OtherIcon } from "@checkzy/ui";
import { findCategory } from "../transactions/categories";
import { categoryLabel, changeBadge, whereItWentSummary } from "./home-text";

const FULL = 100;

const BADGE_TONES = { up: "text-danger", down: "text-primary", new: "rounded-full bg-amber-soft px-2 text-on-amber-soft" };

function Bar({ cents, largestCents }: { cents: number; largestCents: number }) {
  const width = largestCents <= 0 ? 0 : Math.max(2, (cents * FULL) / largestCents);
  return (
    <div aria-hidden="true" className="h-2 overflow-hidden rounded-full bg-primary-soft">
      <div className="h-full rounded-full bg-primary" style={{ width: `${width}%` }} />
    </div>
  );
}

function CategoryRow({ item, largestCents }: { item: CategorySpend; largestCents: number }) {
  const Icon = findCategory(item.categoryId)?.Icon ?? OtherIcon;
  const badge = changeBadge(item.change);
  return (
    <li className="flex flex-col gap-1.5">
      <div className="flex min-h-8 items-center gap-2">
        <Icon aria-hidden="true" className="size-4 shrink-0 text-muted" />
        <span className="min-w-0 flex-1 text-body font-semibold break-words">{categoryLabel(item.categoryId)}</span>
        {badge !== null && (
          <span className={cn("text-caption font-bold whitespace-nowrap", BADGE_TONES[badge.tone])}>
            <span aria-hidden="true">{badge.text}</span>
            <span className="sr-only">{badge.spoken}</span>
          </span>
        )}
        <span className="font-display text-body font-bold whitespace-nowrap tabular-nums">
          {formatWholeRand(item.spent.cents)}
        </span>
      </div>
      <Bar cents={item.spent.cents} largestCents={largestCents} />
    </li>
  );
}

/** "Where it went": the top five categories and Other, bars relative to the largest. */
export function WhereItWentCard({ breakdown }: { breakdown: SpendingBreakdown }) {
  const summary = whereItWentSummary(breakdown);
  const largestCents = breakdown.top[0]?.spent.cents ?? 0;
  return (
    <Card className="flex flex-col gap-3 p-4">
      <section aria-labelledby="where-it-went-title" className="flex flex-col gap-3">
        <div className="flex flex-col gap-0.5">
          <h2 id="where-it-went-title" className="text-heading font-bold">
            Where it went
          </h2>
          <p className="text-meta text-muted">{summary ?? "Nothing spent this cycle yet."}</p>
        </div>
        {breakdown.top.length > 0 && (
          <ul className="flex flex-col gap-3">
            {breakdown.top.map((item) => (
              <CategoryRow key={item.categoryId ?? "needs-category"} item={item} largestCents={largestCents} />
            ))}
            {breakdown.other.cents > 0 && (
              <li className="flex flex-col gap-1.5">
                <div className="flex min-h-8 items-center gap-2">
                  <OtherIcon aria-hidden="true" className="size-4 shrink-0 text-muted" />
                  <span className="min-w-0 flex-1 text-body font-semibold">Other</span>
                  <span className="font-display text-body font-bold whitespace-nowrap tabular-nums">
                    {formatWholeRand(breakdown.other.cents)}
                  </span>
                </div>
                <Bar cents={breakdown.other.cents} largestCents={largestCents} />
              </li>
            )}
          </ul>
        )}
      </section>
    </Card>
  );
}
