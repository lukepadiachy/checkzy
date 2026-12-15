import { QueryClient } from "@tanstack/react-query";

/** Data is local (SQLite), so there is nothing to refetch on window focus. */
export function createAppQueryClient(): QueryClient {
  return new QueryClient({ defaultOptions: { queries: { refetchOnWindowFocus: false } } });
}
