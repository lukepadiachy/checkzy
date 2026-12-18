import type { AccountId } from "@checkzy/core";
import { FilterChip } from "@checkzy/ui";
import type { AccountNames } from "../accounts/accounts";

type Props = {
  accounts: AccountNames;
  /** The account that is on; undefined is "All accounts". */
  selected: AccountId | undefined;
  onSelect: (account: AccountId | undefined) => void;
};

/** All accounts · Capitec · FNB; only worth showing with more than one account. */
export function AccountChips({ accounts, selected, onSelect }: Props) {
  if (!accounts.several) return null;
  return (
    <div
      role="group"
      aria-label="Filter by account"
      className="-mx-4 flex gap-2 overflow-x-auto px-4 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
    >
      {[{ id: undefined, name: "All accounts" }, ...accounts.list].map(({ id, name }) => (
        <FilterChip
          key={name}
          selected={selected === id}
          onClick={() => {
            onSelect(id);
          }}
        >
          {name}
        </FilterChip>
      ))}
    </div>
  );
}
