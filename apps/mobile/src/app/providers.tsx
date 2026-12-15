import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useState, type ReactNode } from "react";
import { createBackStack, type BackStack } from "./back-stack";
import { BackStackContext } from "./back-stack-context";
import type { Container } from "./container";
import { ContainerContext } from "./container-context";

type Props = {
  container: Container;
  /** Shared with the Android back-button bridge (main.tsx). Tests can pass their own. */
  backStack?: BackStack;
  children: ReactNode;
};

export function Providers({ container, backStack, children }: Props) {
  // Data is local (SQLite), so there is nothing to refetch on window focus.
  const [queryClient] = useState(
    () => new QueryClient({ defaultOptions: { queries: { refetchOnWindowFocus: false } } }),
  );
  const [ownBackStack] = useState(createBackStack);
  return (
    <ContainerContext value={container}>
      <BackStackContext value={backStack ?? ownBackStack}>
        <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
      </BackStackContext>
    </ContainerContext>
  );
}
