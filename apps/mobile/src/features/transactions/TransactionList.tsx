import { groupByDay, type Money, type TransactionFilter, type TransactionListItem } from "@checkzy/core";
import { Amount, Button, Card, cn, formatRand, ListIcon, ListRow } from "@checkzy/ui";
import { Link } from "@tanstack/react-router";
import { useWindowVirtualizer } from "@tanstack/react-virtual";
import { useCallback, useEffect, useState } from "react";
import { useContainer } from "../../app/container-context";
import { useTimeToReady } from "../../app/perf-log";
import { useAccountNames } from "../accounts/accounts";
import { CategoryLabel } from "./CategoryLabel";
import { displayName } from "./display-name";
import { formatDay } from "./format-day";
import { OwnTransferBadge } from "./OwnTransferBadge";
import { useOwnTransfers, useRecurringIds, useTransactionPages } from "./queries";
import { RecurringBadge } from "./RecurringBadge";
import { TransactionRowTile } from "./TransactionRowTile";

/** First-guess heights before a row is measured: a day heading and a transaction row (64 dp + padding). */
const DAY_HEIGHT = 44;
const ROW_HEIGHT = 72;
/** Rows drawn beyond the screen each way (about 2 800 px): the WebView scrolls ahead of JavaScript during a fling, so this keeps rows under it. */
const OVERSCAN = 40;
/** Ask for the next page this many rows before the end. */
const PREFETCH_ROWS = 20;

export type EmptyReason = "no-transactions" | "all-categorised" | "no-matches";

type Props = {
  filter: TransactionFilter;
  /** Which empty state fits when nothing matches. */
  emptyReason: EmptyReason;
};

/** 11 Transactions list: grouped by day, newest first, virtualised and paged from the database. */
export function TransactionList({ filter, emptyReason }: Props) {
  const query = useTransactionPages(filter);
  useTimeToReady("Transactions screen: mount to rows", query.isSuccess);

  if (query.isPending) {
    return (
      <p role="status" className="px-1 text-body text-muted">
        Loading your transactions…
      </p>
    );
  }
  if (query.isError) {
    return (
      <Card tone="callout" role="alert" className="flex flex-col items-start gap-3 p-4">
        <p className="text-heading font-bold">Could not load your transactions</p>
        <p className="text-body">They are still safe on your phone. Try again.</p>
        <Button variant="secondary" fullWidth={false} onClick={() => void query.refetch()}>
          Try again
        </Button>
      </Card>
    );
  }

  const { pages } = query.data;
  const dayTotals = new Map<string, Money>(pages.flatMap((page) => page.dayTotals.map((day) => [day.date, day.total])));
  const items = groupByDay(
    pages.flatMap((page) => page.items),
    dayTotals,
  );
  if (items.length === 0) return <EmptyState reason={emptyReason} />;

  return (
    <VirtualRows
      items={items}
      hasMore={query.hasNextPage}
      loadingMore={query.isFetchingNextPage}
      loadMore={() => void query.fetchNextPage()}
    />
  );
}

function EmptyState({ reason }: { reason: EmptyReason }) {
  const text: Record<EmptyReason, { title: string; body: string }> = {
    "no-transactions": { title: "No transactions yet", body: "Import a statement and your transactions appear here." },
    "all-categorised": { title: "Everything has a category", body: "Nothing needs sorting right now." },
    "no-matches": { title: "No transactions match", body: "Try part of a merchant's name, or an amount like 342.60." },
  };
  return (
    <Card className="flex flex-col items-start gap-2 p-4">
      <ListIcon aria-hidden="true" className="size-6 text-primary" />
      <p className="text-heading font-bold">{text[reason].title}</p>
      <p className="text-body text-muted">{text[reason].body}</p>
    </Card>
  );
}

type VirtualRowsProps = {
  items: readonly TransactionListItem[];
  hasMore: boolean;
  loadingMore: boolean;
  loadMore: () => void;
};

/**
 * Only the rows on screen (plus overscan) are in the DOM. The document scrolls, not an inner
 * box, so the router's scroll restoration and the Android overscroll behave as on other screens.
 */
function VirtualRows({ items, hasMore, loadingMore, loadMore }: VirtualRowsProps) {
  const { clock, merchants } = useContainer();
  // Where the list starts on the page: rows are placed relative to it.
  const [scrollMargin, setScrollMargin] = useState(0);
  const measureList = useCallback((node: HTMLDivElement | null) => {
    if (node !== null) setScrollMargin(node.getBoundingClientRect().top + window.scrollY);
  }, []);

  const estimateSize = (index: number) => (items[index]?.kind === "day" ? DAY_HEIGHT : ROW_HEIGHT);
  const virtualizer = useWindowVirtualizer({
    count: items.length,
    estimateSize,
    // An element with no layout yet (or in jsdom) keeps its estimate instead of collapsing to 0.
    measureElement: (element) => element.getBoundingClientRect().height || estimateSize(Number(element.getAttribute("data-index"))),
    getItemKey: (index) => {
      const item = items[index];
      if (item === undefined) return index;
      return item.kind === "day" ? `day-${item.date}` : item.transaction.id;
    },
    overscan: OVERSCAN,
    scrollMargin,
  });
  const visible = virtualizer.getVirtualItems();
  const lastVisible = visible.at(-1)?.index ?? 0;

  useEffect(() => {
    if (hasMore && !loadingMore && lastVisible >= items.length - PREFETCH_ROWS) loadMore();
  }, [hasMore, loadingMore, lastVisible, items.length, loadMore]);

  // Keyed by the loaded rows, so it changes once per page rather than on every scroll frame.
  const loadedIds = items.flatMap((item) => (item.kind === "transaction" ? [item.transaction.id] : []));
  const recurring = useRecurringIds(loadedIds).data;
  const ownTransfers = useOwnTransfers().data;
  const accounts = useAccountNames();
  const today = clock.now();

  return (
    <div className="flex flex-col pb-4">
      <div ref={measureList} className="relative w-full" style={{ height: virtualizer.getTotalSize() }}>
        {visible.map((virtualRow) => {
          const item = items[virtualRow.index];
          if (item === undefined) return null;
          return (
            <div
              key={virtualRow.key}
              data-index={virtualRow.index}
              ref={virtualizer.measureElement}
              className="absolute top-0 left-0 w-full"
              style={{ transform: `translateY(${String(virtualRow.start - virtualizer.options.scrollMargin)}px)` }}
            >
              {item.kind === "day" ? (
                <DayHeading total={item.total} label={formatDay(item.date, today)} first={virtualRow.index === 0} />
              ) : (
                <TransactionRow
                  item={item}
                  title={displayName(item.transaction.description, merchants)}
                  recurring={recurring?.has(item.transaction.id) ?? false}
                  ownTransfer={ownTransfers?.has(item.transaction.id) ?? false}
                  account={accounts.several ? accounts.nameOfStatement(item.transaction.statementId) : null}
                />
              )}
            </div>
          );
        })}
      </div>
      {loadingMore ? (
        <p role="status" className="px-1 pt-3 text-meta text-muted">
          Loading older transactions…
        </p>
      ) : null}
    </div>
  );
}

function DayHeading({ total, label, first }: { total: Money; label: string; first: boolean }) {
  return (
    <div className={cn("flex items-baseline justify-between gap-3 px-1 pb-2", first ? "pt-1" : "pt-4")}>
      <h2 className="text-meta font-bold text-text">
        {label}
      </h2>
      <span className="font-display text-meta font-bold whitespace-nowrap text-muted tabular-nums">
        <span className="sr-only">Total </span>
        {formatRand(total.cents)}
      </span>
    </div>
  );
}

type RowProps = {
  item: Extract<TransactionListItem, { kind: "transaction" }>;
  title: string;
  recurring: boolean;
  ownTransfer: boolean;
  /** The account it came from; null when there is only one. */
  account: string | null;
};

/** One row of a day's card: the day's first row rounds the top, its last the bottom; inset dividers between. */
function TransactionRow({ item, title, recurring, ownTransfer, account }: RowProps) {
  const { transaction, firstOfDay, lastOfDay } = item;
  return (
    <div
      className={cn(
        "relative border-x border-line bg-surface",
        firstOfDay ? "rounded-t-card border-t" : "before:absolute before:inset-x-4 before:top-0 before:h-px before:bg-line before:content-['']",
        lastOfDay && "rounded-b-card border-b",
      )}
    >
      <ListRow
        asChild
        leading={<TransactionRowTile category={transaction.categoryId} />}
        title={title}
        subtitle={
          <span className="inline-flex flex-wrap items-center gap-x-2 gap-y-1">
            <CategoryLabel categoryId={transaction.categoryId} />
            {account === null ? null : <span>· {account}</span>}
            {recurring ? <RecurringBadge /> : null}
            {ownTransfer ? <OwnTransferBadge /> : null}
          </span>
        }
        trailing={<Amount cents={transaction.amount.cents} />}
        className={cn(firstOfDay && "rounded-t-card", lastOfDay && "rounded-b-card")}
      >
        {/* Keeps the list's scroll position: the detail opens as a sheet over it. */}
        <Link to="/transactions/$id" params={{ id: transaction.id }} search resetScroll={false} />
      </ListRow>
    </div>
  );
}
