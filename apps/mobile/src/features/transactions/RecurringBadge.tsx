import { Chip, RecurringIcon } from "@checkzy/ui";

/** "Recurring" pill on a transaction row (11 Transactions). The word carries the meaning, not the colour. */
export function RecurringBadge() {
  return (
    <Chip tone="primary" icon={<RecurringIcon aria-hidden="true" className="size-3.5" />}>
      Recurring
    </Chip>
  );
}
