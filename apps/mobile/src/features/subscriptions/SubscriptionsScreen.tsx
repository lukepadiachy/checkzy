import type { Subscription, SubscriptionOverview } from "@checkzy/core";
import { Button, Card, Chip, formatRand, IconTile, ListRow, RecurringIcon, RowList, ScreenHeader, WarningIcon } from "@checkzy/ui";
import { Link, useNavigate } from "@tanstack/react-router";
import { useAccountNames } from "../accounts/accounts";
import { merchantInitials } from "../home/home-text";
import { IMPORT_PATH } from "../import/statement-picker";
import { useSubscriptionOverview } from "./queries";
import { biggestLine, displayName, labelChip, periodCents, rowSubtitle } from "./subscription-text";

const TITLE = "Subscriptions";
const SUBTITLE = "and debit orders, found in your statements";

/** 14 Subscriptions: totals, Needs attention, Active, and Cancelled or ignored. */
export function SubscriptionsScreen() {
  const query = useSubscriptionOverview();
  return (
    <div className="flex flex-col">
      <ScreenHeader title={TITLE} subtitle={SUBTITLE} />
      <div className="flex flex-col gap-5 px-4">
        {query.isPending ? (
          <Loading />
        ) : query.isError ? (
          <LoadError onRetry={() => void query.refetch()} />
        ) : isEmpty(query.data) ? (
          <Empty />
        ) : (
          <Populated overview={query.data} />
        )}
      </div>
    </div>
  );
}

function isEmpty(overview: SubscriptionOverview): boolean {
  return overview.needsAttention.length + overview.active.length + overview.inactive.length === 0;
}

function Populated({ overview }: { overview: SubscriptionOverview }) {
  return (
    <>
      <TotalsCard overview={overview} />
      {overview.needsAttention.length > 0 && (
        <Section id="needs-attention" title={`Needs attention · ${String(overview.needsAttention.length)}`} warning>
          <Rows items={overview.needsAttention} />
        </Section>
      )}
      {overview.active.length > 0 && (
        <Section id="active" title={`Active · ${String(overview.active.length)}`}>
          <Rows items={overview.active} />
        </Section>
      )}
      {overview.inactive.length > 0 && (
        <Section id="inactive" title={`Cancelled or ignored · ${String(overview.inactive.length)}`} muted>
          <Rows items={overview.inactive} />
        </Section>
      )}
    </>
  );
}

function TotalsCard({ overview }: { overview: SubscriptionOverview }) {
  return (
    <Card role="region" aria-labelledby="totals-title" className="flex flex-col gap-1 p-4">
      <h2 id="totals-title" className="text-meta font-semibold text-muted">
        Every month
      </h2>
      <p className="font-display text-money-xl font-bold tabular-nums" data-testid="monthly-total">
        {formatRand(overview.monthlyTotal.cents)}
      </p>
      <p className="text-meta text-muted">
        {formatRand(overview.yearlyTotal.cents)} a year · {overview.activeCount} active
      </p>
      {overview.biggest !== null && (
        <p className="mt-2 border-t border-line pt-3 text-meta">
          {biggestLine(overview.biggest.names, overview.biggest.sharePercent)}
        </p>
      )}
    </Card>
  );
}

type SectionProps = { id: string; title: string; warning?: boolean; muted?: boolean; children: React.ReactNode };

function Section({ id, title, warning = false, muted = false, children }: SectionProps) {
  return (
    <section aria-labelledby={`${id}-title`} className="flex flex-col gap-2">
      <h2 id={`${id}-title`} className={`flex items-center gap-2 text-heading font-bold ${muted ? "text-muted" : ""}`}>
        {warning && <WarningIcon aria-hidden="true" className="size-4 text-on-amber-soft" />}
        {title}
      </h2>
      <Card className="overflow-hidden p-0">{children}</Card>
    </section>
  );
}

function Rows({ items }: { items: readonly Subscription[] }) {
  return (
    <RowList>
      {items.map((item) => (
        <li key={item.id}>
          <SubscriptionRow item={item} />
        </li>
      ))}
    </RowList>
  );
}

function SubscriptionRow({ item }: { item: Subscription }) {
  const inactive = item.status !== "active";
  const accounts = useAccountNames();
  const account = accounts.several ? accounts.nameOf(item.series.accountId) : null;
  // Labels are for things to act on; a cancelled or ignored row has been dealt with.
  const chip = inactive ? null : labelChip(item);
  return (
    <ListRow
      asChild
      leading={<IconTile tone={inactive ? "neutral" : "primary"}>{merchantInitials(item.name)}</IconTile>}
      title={displayName(item)}
      subtitle={
        <span className="flex flex-col items-start gap-1">
          <span>{rowSubtitle(item, item.alsoPaidFrom.flatMap((id) => accounts.nameOf(id) ?? []))}</span>
          {account !== null && <span>Paid from {account}</span>}
          {chip !== null && <Chip tone={chip.tone}>{chip.text}</Chip>}
        </span>
      }
      trailing={
        <span
          className={`font-display font-bold whitespace-nowrap tabular-nums ${inactive ? "text-muted line-through" : ""}`}
        >
          {inactive && <span className="sr-only">Was </span>}
          {formatRand(periodCents(item))}
        </span>
      }
    >
      <Link to="/subscriptions/$id" params={{ id: item.id }} />
    </ListRow>
  );
}

function Loading() {
  return (
    <div role="status" aria-label="Looking for subscriptions" className="flex flex-col gap-3">
      <div aria-hidden="true" className="h-36 animate-pulse rounded-card bg-line motion-reduce:animate-none" />
      <div aria-hidden="true" className="h-64 animate-pulse rounded-card bg-line motion-reduce:animate-none" />
    </div>
  );
}

function LoadError({ onRetry }: { onRetry: () => void }) {
  return (
    <Card tone="callout" role="alert" className="flex flex-col items-start gap-3 p-4">
      <p className="text-heading font-bold">Could not check for subscriptions</p>
      <p className="text-body">Your transactions are still safe on your phone. Try again.</p>
      <Button variant="secondary" fullWidth={false} onClick={onRetry}>
        Try again
      </Button>
    </Card>
  );
}

function Empty() {
  const navigate = useNavigate();
  return (
    <Card className="flex flex-col items-start gap-2 p-4">
      <RecurringIcon aria-hidden="true" className="size-6 text-primary" />
      <h2 className="text-heading font-bold">No subscriptions or debit orders found</h2>
      <p className="text-body text-muted">
        Checkzy looks for charges that repeat every week, month or year. Import a few months of statements and they show up here.
      </p>
      <Button
        variant="secondary"
        fullWidth={false}
        onClick={() => {
          void navigate({ to: IMPORT_PATH });
        }}
      >
        Import statement
      </Button>
    </Card>
  );
}
