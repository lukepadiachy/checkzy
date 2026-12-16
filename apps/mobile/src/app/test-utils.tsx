import {
  completeOnboarding,
  DEFAULT_PAYDAY_RULE,
  type Clock,
  type PaydayRule,
  type PdfTextExtractor,
  type SharedStatement,
  type SharedStatementSource,
} from "@checkzy/core";
import { createTestStore } from "@checkzy/db/testing";
import { extractPages } from "@checkzy/statement-parsers";
import { openPdfInNode, readFixture } from "@checkzy/statement-parsers/testing";
import { QueryClient } from "@tanstack/react-query";
import { createMemoryHistory, RouterProvider } from "@tanstack/react-router";
import { render } from "@testing-library/react";
import { createBackStack } from "./back-stack";
import { createContainer, type Container } from "./container";
import { readableSampleTransactions } from "./dev/sample-data";
import { Providers } from "./providers";
import { createAppRouter } from "./router";

/** Wed 11 Dec 2024, midday: the readable sample rows fall on 9 to 11 Dec. */
export const TEST_TODAY = new Date(2024, 11, 11, 12);
export const testClock: Clock = { now: () => TEST_TODAY };

/** pdfjs in Node: the same extraction as the phone's worker, on the same thread. */
export const nodePdfTextExtractor: PdfTextExtractor = {
  extract: (bytes, options) => extractPages(openPdfInNode, bytes, options),
};

/** A share source the test drives: `share()` is "Share to Checkzy" from another app. */
export function fakeSharedStatements(): SharedStatementSource & { share(shared: SharedStatement): void } {
  const listeners = new Set<(shared: SharedStatement) => void>();
  return {
    listen(onShared) {
      listeners.add(onShared);
      return Promise.resolve(() => listeners.delete(onShared));
    },
    share(shared) {
      for (const listener of listeners) listener(shared);
    },
  };
}

/** A synthetic fixture PDF as the File the system picker hands over. */
export function fixtureFile(name: string): File {
  return new File([readFixture(name)], name, { type: "application/pdf" });
}

type TestContainerOptions = Partial<Container> & {
  /** Adds the nine readable sample rows. */
  seed?: boolean;
  /** Finished onboarding with this payday (25th by default); null is a first launch. */
  onboardedWith?: PaydayRule | null;
};

/**
 * A container on a real, migrated SQLite database (Node's built-in sqlite, the same Drizzle
 * repositories as the phone). By default onboarding is done, so screens open directly.
 */
export async function createTestContainer({
  seed = true,
  onboardedWith = DEFAULT_PAYDAY_RULE,
  ...overrides
}: TestContainerOptions = {}): Promise<Container> {
  const container = createContainer({
    clock: testClock,
    pdfTextExtractor: nodePdfTextExtractor,
    sharedStatements: fakeSharedStatements(),
    ...createTestStore(),
    ...overrides,
  });
  if (seed) await container.transactions.saveAll(readableSampleTransactions(TEST_TODAY));
  if (onboardedWith !== null) await completeOnboarding(container.settings, onboardedWith);
  return container;
}

/** Renders the whole app at a path with an in-memory history and a back stack the test can press. */
export async function renderApp(initialPath = "/", container?: Container) {
  const appContainer = container ?? (await createTestContainer());
  // Retries off, so error states show at once. A new client per render: nothing cached across "launches".
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  const router = createAppRouter(
    { queryClient, container: appContainer },
    createMemoryHistory({ initialEntries: [initialPath] }),
  );
  const backStack = createBackStack();
  const result = render(
    <Providers container={appContainer} backStack={backStack} queryClient={queryClient}>
      <RouterProvider router={router} />
    </Providers>,
  );
  return { router, backStack, container: appContainer, unmount: result.unmount };
}
