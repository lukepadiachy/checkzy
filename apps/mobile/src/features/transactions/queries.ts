import type { CategoryId, Transaction, TransactionCursor } from "@checkzy/core";
import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useContainer } from "../../app/container-context";

/** Rows per page on the Transactions list. CHE-8 virtualises the list; paging keeps each read small. */
export const PAGE_SIZE = 50;

export const transactionKeys = {
  all: ["transactions"] as const,
  newestFirst: (uncategorisedOnly = false) => [...transactionKeys.all, "newest-first", { uncategorisedOnly }] as const,
  detail: (id: string) => [...transactionKeys.all, "detail", id] as const,
};

export function useTransactionPages(uncategorisedOnly = false) {
  const { transactions } = useContainer();
  return useInfiniteQuery({
    queryKey: transactionKeys.newestFirst(uncategorisedOnly),
    queryFn: ({ pageParam }) => transactions.listNewestFirst({ limit: PAGE_SIZE, after: pageParam, uncategorisedOnly }),
    initialPageParam: null as TransactionCursor | null,
    getNextPageParam: (page) => page.nextCursor,
  });
}

export function useTransaction(id: string) {
  const { transactions } = useContainer();
  return useQuery({ queryKey: transactionKeys.detail(id), queryFn: () => transactions.findById(id) });
}

export function useSetCategory(id: string) {
  const { transactions } = useContainer();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (categoryId: CategoryId) => transactions.setCategory(id, categoryId),
    onSuccess: (_result, categoryId) => {
      // Show the saved category at once, then refresh the list from the database.
      queryClient.setQueryData<Transaction | null>(transactionKeys.detail(id), (old) =>
        old ? { ...old, categoryId } : old,
      );
      return queryClient.invalidateQueries({ queryKey: transactionKeys.all });
    },
  });
}
