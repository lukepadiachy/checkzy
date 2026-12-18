import { parseTransactionSearch, type TransactionFilter } from "@checkzy/core";
import { ScreenHeader, SearchField } from "@checkzy/ui";
import { getRouteApi, Outlet, useNavigate } from "@tanstack/react-router";
import { useDeferredValue, useState } from "react";
import { useAccountNames } from "../accounts/accounts";
import { AccountChips } from "./AccountChips";
import { FilterChips } from "./FilterChips";
import { TransactionList, type EmptyReason } from "./TransactionList";
import { toCategoryFilter, validateTransactionsSearch, type TransactionsSearch } from "./transactions-search";

const route = getRouteApi("/transactions");

function emptyReason(filter: TransactionFilter): EmptyReason {
  if (filter.search.kind !== "none") return "no-matches";
  if (filter.category.kind === "needs-category") return "all-categorised";
  return filter.category.kind === "all" && filter.accountId === undefined ? "no-transactions" : "no-matches";
}

/**
 * 11 Transactions: search, filter chips and the day-grouped list. A transaction's detail
 * (12) opens as a sheet over the list through the child route, so the list keeps its place.
 */
export function TransactionsScreen() {
  const navigate = useNavigate();
  // TanStack Router's hook types resolve to `any` in this setup (TS 6), so re-validate.
  const search: unknown = route.useSearch();
  const params = validateTransactionsSearch(typeof search === "object" && search !== null ? { ...search } : {});
  const chip = params.filter;
  const accounts = useAccountNames();
  // Also drops an account whose last statement was deleted.
  const account = accounts.several ? accounts.list.find(({ id }) => id === params.account)?.id : undefined;
  const [query, setQuery] = useState("");
  // Typing stays responsive on slow phones; the database search follows a moment later.
  const deferredQuery = useDeferredValue(query);
  const filter: TransactionFilter = {
    category: toCategoryFilter(chip),
    search: parseTransactionSearch(deferredQuery),
    ...(account === undefined ? {} : { accountId: account }),
  };

  function select(next: { filter: string | undefined; account: string | undefined }) {
    const search: TransactionsSearch = {
      ...(next.filter === undefined ? {} : { filter: next.filter }),
      ...(next.account === undefined ? {} : { account: next.account }),
    };
    void navigate({ to: "/transactions", search, replace: true });
  }

  return (
    <div className="flex flex-col">
      <ScreenHeader title="Transactions" />
      <div className="flex flex-col gap-2 px-4">
        <SearchField
          label="Search merchants or amounts"
          value={query}
          onChange={(event) => {
            setQuery(event.target.value);
            window.scrollTo({ top: 0 });
          }}
        />
        <AccountChips
          accounts={accounts}
          selected={account}
          onSelect={(next) => {
            select({ filter: chip, account: next });
          }}
        />
        <FilterChips
          selected={chip}
          account={account}
          onSelect={(next) => {
            select({ filter: next, account });
          }}
        />
        <TransactionList filter={filter} emptyReason={emptyReason(filter)} />
      </div>
      <Outlet />
    </div>
  );
}
