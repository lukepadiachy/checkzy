import type { CycleFees } from "@checkzy/core";
import { BankIcon, Card, formatRand, IconTile, ListRow } from "@checkzy/ui";

/** The bank fees card, every bank together: this cycle, and the last three cycles. */
export function BankFeesCard({ fees }: { fees: CycleFees }) {
  return (
    <Card>
      <section aria-labelledby="bank-fees-title">
        <ListRow
          leading={
            <IconTile>
              <BankIcon />
            </IconTile>
          }
          title={<span id="bank-fees-title">Bank fees this cycle</span>}
          subtitle={`${formatRand(fees.lastThreeCycles.cents)} over the last 3 months`}
          trailing={
            <span className="font-display font-bold whitespace-nowrap tabular-nums">
              {formatRand(fees.thisCycle.cents)}
            </span>
          }
        />
      </section>
    </Card>
  );
}
