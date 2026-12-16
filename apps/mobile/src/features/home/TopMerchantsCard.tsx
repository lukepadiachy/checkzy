import type { MerchantSpend } from "@checkzy/core";
import { Card, formatRand, IconTile, ListRow, RowList } from "@checkzy/ui";
import { merchantInitials, timesPaid } from "./home-text";

/** "Top merchants": the five biggest this cycle and how many times each was paid. */
export function TopMerchantsCard({ merchants }: { merchants: readonly MerchantSpend[] }) {
  if (merchants.length === 0) return null;
  return (
    <Card>
      <section aria-labelledby="top-merchants-title">
        <h2 id="top-merchants-title" className="px-4 pt-4 pb-1 text-heading font-bold">
          Top merchants
        </h2>
        <RowList>
          {merchants.map((merchant) => (
            <li key={merchant.name}>
              <ListRow
                leading={<IconTile>{merchantInitials(merchant.name)}</IconTile>}
                title={merchant.name}
                subtitle={timesPaid(merchant.payments)}
                trailing={
                  <span className="font-display font-bold whitespace-nowrap tabular-nums">
                    {formatRand(merchant.spent.cents)}
                  </span>
                }
              />
            </li>
          ))}
        </RowList>
      </section>
    </Card>
  );
}
