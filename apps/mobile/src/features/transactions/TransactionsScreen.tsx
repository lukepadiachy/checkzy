import type { Transaction } from "@checkzy/core";
import { Amount, Button, Card, formatRand, ListIcon, ListRow, RowList, ScreenHeader } from "@checkzy/ui";
import { Link } from "@tanstack/react-router";
import { useContainer } from "../../app/container-context";
import { useTimeToReady } from "../../app/perf-log";
import { findCategory } from "./categories";
import { formatDay } from "./format-day";
import { useTransactionPages } from "./queries";
import { TransactionRowTile } from "./TransactionRowTile";

type DayGroup = { date: string; label: string; headingId: string; totalCents: number; items: Transaction[] };

function groupByDay(transactions: readonly Transaction[], today: Date): DayGroup[] {
  const groups = new Map<string, DayGroup>();
  for (const transaction of transactions) {
    const group = groups.get(transaction.date) ?? {
      date: transaction.date,
      label: formatDay(transaction.date, today),
      // aria-labelledby takes space-separated ids; an ISO date has none.
      headingId: `day-${transaction.date}`,
      totalCents: 0,
      items: [],
    };
    group.totalCents += transaction.amount.cents;
    group.items.push(transaction);
    groups.set(transaction.date, group);
  }
  return [...groups.values()];
}

/**
 * 11 Transactions layout, reading from the on-device database newest first, a page at a time.
 * Search, filters and a virtualised list arrive in CHE-8.
 */
export function TransactionsScreen() {
  const { clock } = useContainer();
  const query = useTransactionPages();
  useTimeToReady("Transactions screen: mount to rows", query.isSuccess);

  return (
    <div className="flex flex-col">
      <ScreenHeader title="Transactions" />
      <div className="flex flex-col gap-4 px-4">
        {query.isPending ? (
          <p role="status" className="px-1 text-body text-muted">
            Loading your transactions…
          </p>
        ) : query.isError ? (
          <Card tone="callout" role="alert" className="flex flex-col items-start gap-3 p-4">
            <p className="text-heading font-bold">Could not load your transactions</p>
            <p className="text-body">They are still safe on your phone. Try again.</p>
            <Button variant="secondary" fullWidth={false} onClick={() => void query.refetch()}>
              Try again
            </Button>
          </Card>
        ) : (
          <TransactionGroups
            groups={groupByDay(
              query.data.pages.flatMap((page) => page.items),
              clock.now(),
            )}
          />
        )}
        {query.hasNextPage ? (
          <Button
            variant="secondary"
            disabled={query.isFetchingNextPage}
            onClick={() => void query.fetchNextPage()}
          >
            {query.isFetchingNextPage ? "Loading…" : "Show older transactions"}
          </Button>
        ) : null}
      </div>
    </div>
  );
}

function TransactionGroups({ groups }: { groups: readonly DayGroup[] }) {
  if (groups.length === 0) {
    return (
      <Card className="flex flex-col items-start gap-2 p-4">
        <ListIcon aria-hidden="true" className="size-6 text-primary" />
        <p className="text-heading font-bold">No transactions yet</p>
        <p className="text-body text-muted">Import a statement and your transactions appear here.</p>
      </Card>
    );
  }
  return groups.map((group) => (
    <section key={group.date} aria-labelledby={group.headingId} className="flex flex-col gap-2">
      <div className="flex items-baseline justify-between gap-3 px-1">
        <h2 id={group.headingId} className="text-meta font-bold text-text">
          {group.label}
        </h2>
        <span className="font-display text-meta font-bold whitespace-nowrap text-muted tabular-nums">
          {formatRand(group.totalCents)}
        </span>
      </div>
      <Card>
        <RowList>
          {group.items.map((transaction) => (
            <li key={transaction.id}>
              <ListRow
                asChild
                leading={<TransactionRowTile category={transaction.categoryId} />}
                title={transaction.description}
                subtitle={<CategoryLabel categoryId={transaction.categoryId} />}
                trailing={<Amount cents={transaction.amount.cents} />}
                className="rounded-card"
              >
                <Link to="/transactions/$id" params={{ id: transaction.id }} />
              </ListRow>
            </li>
          ))}
        </RowList>
      </Card>
    </section>
  ));
}

function CategoryLabel({ categoryId }: { categoryId: string | null }) {
  const category = findCategory(categoryId);
  if (category === undefined) {
    return <span className="text-on-amber-soft">Needs a category</span>;
  }
  return category.label;
}
