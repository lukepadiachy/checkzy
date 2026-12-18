import type { CycleFees } from "@checkzy/core";
import { BankIcon, Card, formatRand, IconTile, ListRow } from "@checkzy/ui";
import { BANK_NAMES } from "../import/banks";

/** The bank fees card: this cycle and the last three cycles, then each bank on its own when there are several. */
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
        {fees.byBank.length > 0 && (
          // No list or group role: Android would read each row as one run-together string, or only the group's label.
          <div className="mx-4 border-t border-line py-1">
            {fees.byBank.map(({ bankId, thisCycle, lastThreeCycles }) => (
              <div key={bankId} className="flex items-center justify-between gap-3 py-2">
                <span className="flex flex-col">
                  <span className="text-body font-semibold">{BANK_NAMES[bankId] ?? bankId}</span>
                  <span className="text-meta text-muted">{`${formatRand(lastThreeCycles.cents)} over the last 3 months`}</span>
                </span>
                <span className="font-display font-bold whitespace-nowrap tabular-nums">{formatRand(thisCycle.cents)}</span>
              </div>
            ))}
          </div>
        )}
      </section>
    </Card>
  );
}
