import { Chip, TransfersIcon } from "@checkzy/ui";

/** Marks money moved between the user's own accounts. The words carry the meaning, not the colour. */
export function OwnTransferBadge() {
  return (
    <Chip tone="neutral" icon={<TransfersIcon aria-hidden="true" className="size-3.5" />}>
      Between your accounts
    </Chip>
  );
}
