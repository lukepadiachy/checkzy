import { localIsoDate, priceHistory, reminderTime, subscriptionCharges, type ReminderChange, type Subscription } from "@checkzy/core";
import {
  Amount,
  BellIcon,
  Button,
  Card,
  ChevronLeftIcon,
  Chip,
  cn,
  formatDayMonth,
  formatRand,
  IconTile,
  LockIcon,
  SparklesIcon,
  Switch,
} from "@checkzy/ui";
import { useCanGoBack, useRouter } from "@tanstack/react-router";
import { useState } from "react";
import { useAccountNames } from "../accounts/accounts";
import { merchantInitials } from "../home/home-text";
import { useReminderPermission, useSetSubscriptionReminder, useSetSubscriptionStatus, useSubscription } from "./queries";
import {
  displayName,
  historySummary,
  kindLabel,
  periodCents,
  periodLabel,
  perPeriod,
  recurringReasons,
  riseBadge,
  shortRand,
} from "./subscription-text";

/** 15 Subscription detail; also where a reminder notification opens. */
export function SubscriptionDetailScreen({ id }: { id: string }) {
  const query = useSubscription(id);
  const router = useRouter();
  const canGoBack = useCanGoBack();
  const back = () => {
    // Opened from a notification there is no history: go to the list instead of leaving the app.
    if (canGoBack) router.history.back();
    else void router.navigate({ to: "/subscriptions", replace: true });
  };

  return (
    <div className="flex flex-col gap-4 px-4 pt-2">
      <button
        type="button"
        onClick={back}
        className="-ml-2 inline-flex min-h-12 items-center gap-1 self-start rounded-full pr-3 pl-2 text-heading font-semibold text-muted active:bg-primary-soft focus-visible:outline-2 focus-visible:outline-primary"
      >
        <ChevronLeftIcon aria-hidden="true" className="size-6 text-text" />
        Subscriptions
      </button>
      {query.isPending ? (
        <div role="status" aria-label="Loading subscription" className="h-64 animate-pulse rounded-card bg-line motion-reduce:animate-none" />
      ) : query.isError ? (
        <Card tone="callout" role="alert" className="flex flex-col items-start gap-3 p-4">
          <p className="text-heading font-bold">Could not load this subscription</p>
          <Button variant="secondary" fullWidth={false} onClick={() => void query.refetch()}>
            Try again
          </Button>
        </Card>
      ) : query.data === null ? (
        <Card className="flex flex-col gap-2 p-4">
          <h1 className="text-heading font-bold">Not found any more</h1>
          <p className="text-body text-muted">This charge no longer looks like a subscription in your statements.</p>
        </Card>
      ) : (
        <Detail item={query.data.subscription} />
      )}
    </div>
  );
}

function Detail({ item }: { item: Subscription }) {
  const badge = riseBadge(item);
  const accounts = useAccountNames();
  const account = accounts.several ? accounts.nameOf(item.series.accountId) : null;
  const alsoPaidFrom = item.alsoPaidFrom.flatMap((id) => accounts.nameOf(id) ?? []);
  return (
    <>
      <header className="flex items-center gap-3">
        <IconTile className="size-14 text-heading">{merchantInitials(item.name)}</IconTile>
        <div className="flex min-w-0 flex-col">
          <h1 className="font-display text-title font-bold break-words">{displayName(item)}</h1>
          <p className="text-meta text-muted">
            {kindLabel(item)} · {item.status === "active" ? `next expected ${formatDayMonth(item.nextCharge)}` : `last charged ${formatDayMonth(item.lastCharged)}`}
          </p>
          {account !== null && (
            <p className="text-meta text-muted">
              Paid from {account}
              {alsoPaidFrom.length > 0 && `, and also from ${alsoPaidFrom.join(" and ")}`}
            </p>
          )}
        </div>
      </header>
      <div className="flex flex-wrap items-end gap-x-3 gap-y-1">
        <p className="font-display text-money-xl font-bold tabular-nums">
          {formatRand(periodCents(item))}
          <span className="ml-1 font-sans text-body font-normal text-muted">{perPeriod(item.series.cadence)}</span>
        </p>
        {badge !== null && (
          <Chip tone="danger" className="mb-2 text-meta">
            {badge}
          </Chip>
        )}
      </div>
      <PriceHistoryCard item={item} />
      <ReasonsCard item={item} />
      <ChargesCard item={item} />
      {item.status === "active" && <ReminderToggle item={item} />}
      <Actions item={item} />
    </>
  );
}

function PriceHistoryCard({ item }: { item: Subscription }) {
  const points = priceHistory(item.series);
  const tallest = Math.max(1, ...points.map((point) => point.amountCents ?? 0));
  const latest = periodCents(item);
  const changed = item.series.evidence.priceChanges.length > 0;
  return (
    <Card role="region" aria-labelledby="price-history-title" className="flex flex-col gap-3 p-4">
      <div className="flex flex-col gap-0.5">
        <h2 id="price-history-title" className="text-heading font-bold">
          Price history
        </h2>
        <p className="text-meta text-muted">{historySummary(item, points)}</p>
      </div>
      <ol className="flex h-36 items-end gap-2" aria-label="Charged per period">
        {points.map((point) => {
          const label = periodLabel(item.series.cadence, point.period);
          const height = point.amountCents === null ? 0 : Math.max(8, Math.round((point.amountCents / tallest) * 100));
          const highlight = changed && point.amountCents === latest;
          return (
            <li
              key={point.period}
              aria-label={`${label}: ${point.amountCents === null ? "no charge" : formatRand(point.amountCents)}`}
              className="flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-1"
            >
              <span aria-hidden="true" className={cn("text-caption font-bold tabular-nums", highlight ? "text-on-amber-soft" : "text-muted")}>
                {point.amountCents === null ? "–" : shortRand(point.amountCents).replace(/\.\d\d$/, "")}
              </span>
              <span aria-hidden="true" className="flex w-full flex-1 items-end">
                <span
                  style={{ height: `${String(height)}%` }}
                  className={cn("w-full rounded-t-md", highlight ? "bg-amber" : "bg-primary/35")}
                />
              </span>
              <span aria-hidden="true" className="text-caption text-muted">
                {label}
              </span>
            </li>
          );
        })}
      </ol>
    </Card>
  );
}

function ReasonsCard({ item }: { item: Subscription }) {
  return (
    <Card role="region" aria-labelledby="reasons-title" className="flex flex-col gap-2 p-4">
      <h2 id="reasons-title" className="flex items-center gap-2 text-heading font-bold">
        <SparklesIcon aria-hidden="true" className="size-5 text-primary" />
        Why we think it's recurring
      </h2>
      <ul className="flex list-disc flex-col gap-1 pl-5 text-body">
        {recurringReasons(item.series.evidence).map((reason) => (
          <li key={reason}>{reason}</li>
        ))}
      </ul>
      <p className="flex items-center gap-1.5 text-caption text-muted">
        <LockIcon aria-hidden="true" className="size-3.5" />
        Worked out on your phone
      </p>
    </Card>
  );
}

function longDate(date: string): string {
  return `${formatDayMonth(date)} ${date.slice(0, 4)}`;
}

function ChargesCard({ item }: { item: Subscription }) {
  const charges = subscriptionCharges(item.series);
  return (
    <Card role="region" aria-labelledby="charges-title" className="flex flex-col p-4 pb-1">
      <h2 id="charges-title" className="border-b border-line pb-2 text-heading font-bold">
        Charges
      </h2>
      <ul>
        {charges.map((charge) => (
          <li key={charge.id} className="flex min-h-12 items-center justify-between gap-3 border-b border-line text-body last:border-b-0">
            <span>{longDate(charge.date)}</span>
            <Amount cents={charge.amount.cents} />
          </li>
        ))}
      </ul>
    </Card>
  );
}

const REMINDER_LABEL = "Remind me 2 days before the next charge";

function reminderHelp(item: Subscription, permission: string | undefined, refused: ReminderChange | null): string {
  if (permission === "unsupported" || refused === "unsupported") return "Reminders work in the Checkzy app on your phone, not in the browser.";
  if (refused === "permission-denied" || (permission === "denied" && !item.reminder)) {
    return "Notifications are off for Checkzy, so it can't remind you. Turn them on in your phone's Settings, under Apps, Checkzy, Notifications.";
  }
  if (item.reminder) return `You'll get a notification on ${formatDayMonth(localIsoDate(reminderTime(item.nextCharge)))}, on your phone only.`;
  return "A notification on your phone, nothing is sent anywhere.";
}

function ReminderToggle({ item }: { item: Subscription }) {
  const permission = useReminderPermission().data;
  const setReminder = useSetSubscriptionReminder(item.id);
  const [refused, setRefused] = useState<ReminderChange | null>(null);
  const unsupported = permission === "unsupported";
  return (
    <Card className="flex items-start gap-3 px-4 py-2">
      <BellIcon aria-hidden="true" className="mt-3.5 size-5 shrink-0 text-muted" />
      <div className="flex min-w-0 flex-1 flex-col">
        <Switch
          checked={item.reminder}
          disabled={unsupported || setReminder.isPending}
          label={REMINDER_LABEL}
          description={reminderHelp(item, permission, refused)}
          onCheckedChange={(on) => {
            setRefused(null);
            setReminder.mutate(on, {
              onSuccess: (result) => {
                if (result === "permission-denied" || result === "unsupported") setRefused(result);
              },
            });
          }}
        />
        {setReminder.isError && (
          <p role="alert" className="pb-2 text-meta text-danger">
            Could not change the reminder. Try again.
          </p>
        )}
      </div>
    </Card>
  );
}

function Actions({ item }: { item: Subscription }) {
  const setStatus = useSetSubscriptionStatus(item.id);
  const busy = setStatus.isPending;
  return (
    <div className="flex flex-col gap-2 pb-4">
      {item.status === "active" ? (
        <div className="grid grid-cols-2 gap-2.5">
          <Button disabled={busy} onClick={() => { setStatus.mutate("cancelled"); }}>
            Mark as cancelled
          </Button>
          <Button variant="secondary" disabled={busy} onClick={() => { setStatus.mutate("ignored"); }}>
            Ignore
          </Button>
        </div>
      ) : (
        <>
          <p className="text-meta text-muted">
            {item.status === "cancelled" ? "You marked this as cancelled." : "You're ignoring this one."} It's left out of your totals.
          </p>
          <Button variant="secondary" disabled={busy} onClick={() => { setStatus.mutate("active"); }}>
            Restore to active
          </Button>
        </>
      )}
      {setStatus.isError && (
        <p role="alert" className="text-meta text-danger">
          Could not save that. Try again.
        </p>
      )}
    </div>
  );
}
