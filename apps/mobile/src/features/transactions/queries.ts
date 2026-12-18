import {
  applyToMerchant,
  changeCategory,
  merchantRuleStatus,
  stopApplyingToMerchant,
  type CategoriseTransactionDeps,
  type AccountId,
  type CategoryId,
  type Transaction,
  type TransactionCursor,
  type TransactionFilter,
} from "@checkzy/core";
import { keepPreviousData, useInfiniteQuery, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useContainer } from "../../app/container-context";

/** Rows per page read from the database; the virtualised list asks for the next page near its end. */
export const PAGE_SIZE = 50;

/** Every key here sits under `all`, as do Home's: any category change refreshes Transactions and Home together. */
export const transactionKeys = {
  all: ["transactions"] as const,
  list: (filter: TransactionFilter) => [...transactionKeys.all, "list", filter] as const,
  uncategorisedCount: (accountId: AccountId | undefined) => [...transactionKeys.all, "uncategorised-count", accountId ?? null] as const,
  ownTransfers: () => [...transactionKeys.all, "own-transfers"] as const,
  detail: (id: string) => [...transactionKeys.all, "detail", id] as const,
  merchantRule: (id: string) => [...transactionKeys.all, "merchant-rule", id] as const,
  recurring: (ids: readonly string[]) => [...transactionKeys.all, "recurring", ids] as const,
};

export function useTransactionPages(filter: TransactionFilter) {
  const { transactions } = useContainer();
  return useInfiniteQuery({
    queryKey: transactionKeys.list(filter),
    queryFn: ({ pageParam }) => transactions.listNewestFirst({ limit: PAGE_SIZE, after: pageParam, filter }),
    initialPageParam: null as TransactionCursor | null,
    getNextPageParam: (page) => page.nextCursor,
    // While a new search runs, keep showing the last results instead of a loading state per keystroke.
    placeholderData: keepPreviousData,
  });
}

/** The N in "Needs a category (N)". */
export function useUncategorisedCount(accountId: AccountId | undefined) {
  const { transactions } = useContainer();
  return useQuery({
    queryKey: transactionKeys.uncategorisedCount(accountId),
    queryFn: () => transactions.countUncategorised(accountId),
    placeholderData: keepPreviousData,
  });
}

/** Transactions that moved money between the user's own accounts. */
export function useOwnTransfers() {
  const { ownTransfers } = useContainer();
  return useQuery({ queryKey: transactionKeys.ownTransfers(), queryFn: () => ownTransfers.find() });
}

/** The subset of `ids` that are recurring charges (badge); empty until CHE-9. */
export function useRecurringIds(ids: readonly string[]) {
  const { recurringTransactions } = useContainer();
  return useQuery({
    queryKey: transactionKeys.recurring(ids),
    queryFn: () => recurringTransactions.recurringAmong(ids),
    enabled: ids.length > 0,
    placeholderData: keepPreviousData,
  });
}

export function useTransaction(id: string) {
  const { transactions } = useContainer();
  return useQuery({ queryKey: transactionKeys.detail(id), queryFn: () => transactions.findById(id) });
}

function useCategoriseDeps(): CategoriseTransactionDeps {
  const { transactions, merchantRules, merchants } = useContainer();
  return { transactions, merchantRules, merchants };
}

/** "Apply to all <merchant>": the count and whether the rule is on. null when the row has no merchant. */
export function useMerchantRuleStatus(transaction: Transaction) {
  const deps = useCategoriseDeps();
  return useQuery({
    queryKey: transactionKeys.merchantRule(transaction.id),
    queryFn: () => merchantRuleStatus(deps, transaction),
  });
}

function useRefreshTransactions() {
  const queryClient = useQueryClient();
  // Lists, counts, the detail and Home all read the changed rows.
  return () => queryClient.invalidateQueries({ queryKey: transactionKeys.all });
}

/** Saves a category the user picked; with the merchant's rule on, for all of that merchant's rows. */
export function useChangeCategory(id: string) {
  const deps = useCategoriseDeps();
  const refresh = useRefreshTransactions();
  return useMutation({
    mutationFn: (categoryId: CategoryId) => changeCategory(deps, id, categoryId),
    onSuccess: refresh,
  });
}

/** The "Apply to all <merchant> transactions" switch. */
export function useApplyToMerchant(id: string) {
  const deps = useCategoriseDeps();
  const refresh = useRefreshTransactions();
  return useMutation({
    mutationFn: async (on: boolean) => {
      if (on) await applyToMerchant(deps, id);
      else await stopApplyingToMerchant(deps, id);
    },
    onSuccess: refresh,
  });
}
