import type { AccountId } from "@checkzy/core";
import { FilterChip } from "@checkzy/ui";
import { CATEGORIES } from "./categories";
import { useUncategorisedCount } from "./queries";
import { NEEDS_CATEGORY } from "./transactions-search";

type Props = {
  /** The chip that is on; undefined is "All". */
  selected: string | undefined;
  /** The account the count is for; undefined is every account. */
  account: AccountId | undefined;
  onSelect: (filter: string | undefined) => void;
};

/** All · Needs a category (N) · one chip per category, scrolling sideways (11 Transactions). */
export function FilterChips({ selected, account, onSelect }: Props) {
  const count = useUncategorisedCount(account).data;
  return (
    <div
      role="group"
      aria-label="Filter transactions"
      className="-mx-4 flex gap-2 overflow-x-auto px-4 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
    >
      <FilterChip
        selected={selected === undefined}
        onClick={() => {
          onSelect(undefined);
        }}
      >
        All
      </FilterChip>
      <FilterChip
        selected={selected === NEEDS_CATEGORY}
        attention={count !== undefined && count > 0}
        onClick={() => {
          onSelect(NEEDS_CATEGORY);
        }}
      >
        Needs a category{count === undefined ? "" : ` (${String(count)})`}
      </FilterChip>
      {CATEGORIES.map(({ id, label }) => (
        <FilterChip
          key={id}
          selected={selected === id}
          onClick={() => {
            onSelect(id);
          }}
        >
          {label}
        </FilterChip>
      ))}
    </div>
  );
}
