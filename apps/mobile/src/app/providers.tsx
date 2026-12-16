import { QueryClientProvider, type QueryClient } from "@tanstack/react-query";
import { useState, type ReactNode } from "react";
import { createImportSession } from "../features/import/import-session";
import { ImportSessionContext } from "../features/import/import-session-context";
import { createBackStack, type BackStack } from "./back-stack";
import { BackStackContext } from "./back-stack-context";
import type { Container } from "./container";
import { ContainerContext } from "./container-context";

type Props = {
  container: Container;
  /** Shared with the Android back-button bridge (main.tsx). Tests can pass their own. */
  backStack?: BackStack;
  /** Shared with the router context (its start-up gate reads settings through it). */
  queryClient: QueryClient;
  children: ReactNode;
};

export function Providers({ container, backStack, queryClient, children }: Props) {
  const [ownBackStack] = useState(createBackStack);
  // One import at a time, app-wide: a share can start one from any screen.
  const [importSession] = useState(() => createImportSession(container.statementImporter));
  return (
    <ContainerContext value={container}>
      <BackStackContext value={backStack ?? ownBackStack}>
        <ImportSessionContext value={importSession}>
          <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
        </ImportSessionContext>
      </BackStackContext>
    </ContainerContext>
  );
}
