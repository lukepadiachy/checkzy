import { Amount, Card, formatRand, ListRow, RowList, ScreenHeader } from "@checkzy/ui";
import { Link } from "@tanstack/react-router";
import { findCategory } from "./categories";
import { SAMPLE_TRANSACTIONS, type SampleTransaction } from "./sample-transactions";
import { TransactionRowTile } from "./TransactionRowTile";

type DayGroup = { day: string; headingId: string; totalCents: number; items: SampleTransaction[] };

function groupByDay(transactions: readonly SampleTransaction[]): DayGroup[] {
  const groups = new Map<string, DayGroup>();
  for (const transaction of transactions) {
    const group = groups.get(transaction.day) ?? {
      day: transaction.day,
      // aria-labelledby takes space-separated ids, so the id must not contain spaces.
      headingId: `day-${transaction.day.replaceAll(" ", "-")}`,
      totalCents: 0,
      items: [],
    };
    group.totalCents += transaction.cents;
    group.items.push(transaction);
    groups.set(transaction.day, group);
  }
  return [...groups.values()];
}

/** Shell placeholder (11 Transactions layout). Search, filters and real data arrive in CHE-8. */
export function TransactionsScreen() {
  const groups = groupByDay(SAMPLE_TRANSACTIONS);
  return (
    <div className="flex flex-col">
      <ScreenHeader title="Transactions" />
      <div className="flex flex-col gap-4 px-4">
        <Card tone="callout" className="px-4 py-3 text-meta">
          <strong className="font-semibold">Sample data.</strong> Your real transactions appear here after you import a
          statement.
        </Card>
        {groups.map((group) => (
          <section key={group.day} aria-labelledby={group.headingId} className="flex flex-col gap-2">
            <div className="flex items-baseline justify-between gap-3 px-1">
              <h2 id={group.headingId} className="text-meta font-bold text-text">
                {group.day}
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
                      leading={<TransactionRowTile category={transaction.category} />}
                      title={transaction.merchant}
                      subtitle={<CategoryLabel transaction={transaction} />}
                      trailing={<Amount cents={transaction.cents} />}
                      className="rounded-card"
                    >
                      <Link to="/transactions/$id" params={{ id: transaction.id }} />
                    </ListRow>
                  </li>
                ))}
              </RowList>
            </Card>
          </section>
        ))}
      </div>
    </div>
  );
}

function CategoryLabel({ transaction }: { transaction: SampleTransaction }) {
  const category = findCategory(transaction.category);
  if (category === undefined) {
    return <span className="text-on-amber-soft">Needs a category</span>;
  }
  return category.label;
}
