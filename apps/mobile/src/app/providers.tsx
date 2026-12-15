import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useState, type ReactNode } from "react";
import type { Container } from "./container";
import { ContainerContext } from "./container-context";

type Props = {
  container: Container;
  children: ReactNode;
};

export function Providers({ container, children }: Props) {
  // Data is local (SQLite), so there is nothing to refetch on window focus.
  const [queryClient] = useState(
    () => new QueryClient({ defaultOptions: { queries: { refetchOnWindowFocus: false } } }),
  );
  return (
    <ContainerContext value={container}>
      <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
    </ContainerContext>
  );
}
