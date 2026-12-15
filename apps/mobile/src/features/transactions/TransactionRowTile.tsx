import { IconTile, OtherIcon } from "@checkzy/ui";
import { findCategory } from "./categories";

/** Category icon tile; amber "…" when the transaction still needs a category. */
export function TransactionRowTile({ category }: { category: string | null }) {
  const found = findCategory(category);
  if (found === undefined) {
    return (
      <IconTile tone="amber">
        <OtherIcon />
      </IconTile>
    );
  }
  return (
    <IconTile>
      <found.Icon />
    </IconTile>
  );
}
