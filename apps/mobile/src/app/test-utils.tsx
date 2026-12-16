import {
  StatementImportError,
  completeOnboarding,
  DEFAULT_PAYDAY_RULE,
  type Clock,
  type PaydayRule,
  type PdfTextExtractor,
  type Reminder,
  type ReminderPermission,
  type ReminderScheduler,
  type SharedStatement,
  type SharedStatementSource,
  type StatementPage,
} from "@checkzy/core";
import { merchantNormaliser } from "@checkzy/categorisation";
import { createTestStore } from "@checkzy/db/testing";
import { extractPages } from "@checkzy/statement-parsers";
import { openPdfInNode, readFixture } from "@checkzy/statement-parsers/testing";
import { createHash } from "node:crypto";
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

/** Pages already read per PDF (by content hash), so each fixture goes through pdfjs once per test file. */
const readPages = new Map<string, readonly StatementPage[]>();

/**
 * pdfjs in Node: the same extraction as the phone's worker, on the same thread. A PDF it has
 * read before replays its pages (with the same per-page progress) instead of parsing again,
 * which keeps screen tests fast on a busy CI runner. Password attempts always use pdfjs.
 */
export const nodePdfTextExtractor: PdfTextExtractor = {
  async extract(bytes, options) {
    if (options?.password !== undefined) return extractPages(openPdfInNode, bytes, options);
    // Hashed before pdfjs reads it: pdfjs detaches the buffer.
    const key = createHash("sha256").update(bytes).digest("hex");
    const known = readPages.get(key);
    if (known === undefined) {
      const pages = await extractPages(openPdfInNode, bytes, options);
      readPages.set(key, pages);
      return pages;
    }
    for (let page = 1; page <= known.length; page += 1) {
      if (options?.signal?.aborted === true) throw new StatementImportError("cancelled", "The import was cancelled.");
      options?.onPage?.(page, known.length);
    }
    return known;
  },
};

/** Reads fixtures through pdfjs ahead of the tests (a `beforeAll`), so no test pays pdfjs's cold start. */
export async function preloadFixturePages(names: readonly string[]): Promise<void> {
  for (const name of names) await nodePdfTextExtractor.extract(readFixture(name));
}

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

/** A notification scheduler the test drives: set what Android answers, read what was scheduled, tap a reminder. */
export function fakeReminders(permission: ReminderPermission = "granted", afterPrompt: ReminderPermission = permission) {
  const state = { permission, prompts: 0, scheduled: [] as readonly Reminder[] };
  const listeners = new Set<(id: string) => void>();
  const scheduler: ReminderScheduler = {
    permission: () => Promise.resolve(state.permission),
    requestPermission: () => {
      state.prompts += 1;
      state.permission = afterPrompt;
      return Promise.resolve(state.permission);
    },
    replaceAll: (reminders) => {
      state.scheduled = reminders;
      return Promise.resolve();
    },
    listenForOpens: (onOpen) => {
      listeners.add(onOpen);
      return Promise.resolve(() => listeners.delete(onOpen));
    },
  };
  return {
    scheduler,
    state,
    tap(subscriptionId: string) {
      for (const listener of listeners) listener(subscriptionId);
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
    reminders: fakeReminders().scheduler,
    ...createTestStore({ merchants: merchantNormaliser }),
    ...overrides,
  });
  if (seed) await container.transactions.saveAll(readableSampleTransactions(TEST_TODAY));
  if (onboardedWith !== null) await completeOnboarding(container.settings, onboardedWith);
  return container;
}

/** Renders the whole app at a path with an in-memory history and a back stack the test can press. */
export async function renderApp(initialPath = "/", container?: Container, options: { staleTime?: number } = {}) {
  const appContainer = container ?? (await createTestContainer());
  // Retries off, so error states show at once. A new client per render: nothing cached across "launches".
  // A long staleTime proves a screen refreshes because its data was invalidated, not because it remounted.
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false, staleTime: options.staleTime ?? 0 }, mutations: { retry: false } },
  });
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
  return { router, backStack, queryClient, container: appContainer, unmount: result.unmount };
}
