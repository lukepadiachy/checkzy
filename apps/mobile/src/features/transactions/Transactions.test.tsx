import { createImportCategoriser } from "@checkzy/categorisation";
import type { RecurringLookup, Transaction } from "@checkzy/core";
import { act, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it } from "vitest";
import { transactionsSampleTransactions } from "../../app/dev/transactions-sample";
import { createTestContainer, renderApp, TEST_TODAY } from "../../app/test-utils";

/* Synthetic data only (app/dev/transactions-sample.ts). TEST_TODAY is Wed 11 Dec 2024. */

type User = ReturnType<typeof userEvent.setup>;

async function sampleContainer(overrides: { recurringTransactions?: RecurringLookup } = {}) {
  const container = await createTestContainer({ seed: false, ...overrides });
  await container.transactions.saveAll(transactionsSampleTransactions(TEST_TODAY));
  return container;
}

async function openTransactions(path = "/transactions", overrides: { recurringTransactions?: RecurringLookup } = {}) {
  return renderApp(path, await sampleContainer(overrides));
}

/** Row links by their accessible name (merchant, category, amount). */
function rowNames(): string[] {
  return screen.queryAllByRole("link", { name: /−R|R\d/ }).map((link) => link.textContent);
}

afterEach(() => {
  Object.defineProperty(window, "scrollY", { configurable: true, value: 0 });
});

/** The row that opens one transaction (names are cleaned, so ids are the reliable handle). */
function rowLink(id: string): HTMLElement | null {
  return document.querySelector(`a[href="/transactions/${id}"]`);
}

/** jsdom has no scrolling: set the window's offset and tell listeners, as a fling would. */
function scrollWindowTo(top: number) {
  act(() => {
    Object.defineProperty(window, "scrollY", { configurable: true, value: top });
    window.dispatchEvent(new Event("scroll"));
  });
}

async function search(user: User, text: string) {
  const box = screen.getByRole("searchbox", { name: "Search merchants or amounts" });
  await user.clear(box);
  await user.type(box, text);
}

const KWIKSPAR_ROWS = 7;

/** Waits for "Categorised by you" (the label is split by its bold part). */
function categorisedByYou() {
  return screen.findByText((_, element) => element?.tagName === "SPAN" && element.textContent === "Categorised by you");
}

describe("11 Transactions: the list", () => {
  it("groups rows by day, newest first, and each day shows its total", async () => {
    await openTransactions();

    await screen.findAllByRole("link", { name: /Kwikspar/ });
    const days = screen.getAllByRole("heading", { level: 2 }).map((heading) => heading.textContent);
    expect(days.slice(0, 3)).toEqual(["Wed 11 Dec", "Tue 10 Dec", "Mon 9 Dec"]);
    // 11 Dec: -R342.60, -R188.00 and -R7.50.
    expect(screen.getByRole("heading", { level: 2, name: "Wed 11 Dec" }).parentElement).toHaveTextContent("Total −R538.10");
  });

  it("shows the cleaned merchant name, the category and the amount on each row", async () => {
    await openTransactions();
    const [newest] = await screen.findAllByRole("link", { name: /Kwikspar/ });
    expect(newest).toHaveTextContent("Kwikspar");
    expect(newest).toHaveTextContent("Groceries");
    expect(newest).toHaveTextContent("−R342.60");
  });

  it("shows a loading state while the database opens", async () => {
    const container = await sampleContainer();
    await renderApp("/transactions", {
      ...container,
      transactions: { ...container.transactions, listNewestFirst: () => new Promise(() => undefined) },
    });
    expect(await screen.findByText("Loading your transactions…")).toHaveAttribute("role", "status");
  });

  it("shows an error with a retry that recovers", async () => {
    const user = userEvent.setup();
    const container = await sampleContainer();
    let fail = true;
    const listNewestFirst: typeof container.transactions.listNewestFirst = (options) =>
      fail ? Promise.reject(new Error("database locked")) : container.transactions.listNewestFirst(options);
    await renderApp("/transactions", { ...container, transactions: { ...container.transactions, listNewestFirst } });

    expect(await screen.findByRole("alert")).toHaveTextContent("Could not load your transactions");
    fail = false;
    await user.click(screen.getByRole("button", { name: "Try again" }));

    expect((await screen.findAllByRole("link", { name: /Kwikspar/ })).length).toBeGreaterThan(0);
  });

  it("shows the empty state when nothing has been imported", async () => {
    await renderApp("/transactions", await createTestContainer({ seed: false }));
    expect(await screen.findByText("No transactions yet")).toBeInTheDocument();
  });

  it("loads older pages from the database as the list reaches its end", async () => {
    const container = await createTestContainer({ seed: false });
    const rows: Transaction[] = Array.from({ length: 300 }, (_, index) => ({
      id: `p-${String(index).padStart(3, "0")}`,
      date: "2024-12-01",
      description: `SAMPLE ROW ${String(index).padStart(3, "0")}`,
      amount: { cents: -100 },
      balance: null,
      categoryId: null,
      categorySource: null,
      statementId: null,
    }));
    await container.transactions.saveAll(rows);
    await renderApp("/transactions", container);

    await waitFor(() => {
      expect(rowLink("p-299")).toBeInTheDocument();
    });

    // Scroll to the end until the oldest row has been paged in from the database.
    await waitFor(
      () => {
        scrollWindowTo(1_000_000);
        expect(rowLink("p-000")).toBeInTheDocument();
      },
      { timeout: 5_000 },
    );
    // Virtualised: the newest rows are no longer in the page once the list is scrolled to its end.
    expect(rowLink("p-299")).not.toBeInTheDocument();
    expect(document.querySelectorAll('a[href^="/transactions/p-"]').length).toBeLessThan(120);
  });
});

describe("11 Transactions: search", () => {
  it('"kwik" shows only the Kwikspar transactions', async () => {
    const user = userEvent.setup();
    await openTransactions();
    await screen.findAllByRole("link", { name: /Kwikspar/ });

    await search(user, "kwik");

    await waitFor(() => {
      expect(rowNames()).toHaveLength(KWIKSPAR_ROWS);
    });
    expect(rowNames().every((name) => name.startsWith("Kwikspar"))).toBe(true);
  });

  it.each(["342.60", "342,60", "R342.60", "-342.60"])('"%s" finds the -R342.60 Kwikspar purchase', async (query) => {
    const user = userEvent.setup();
    await openTransactions();
    await screen.findAllByRole("link", { name: /Kwikspar/ });

    await search(user, query);

    await waitFor(() => {
      expect(rowNames()).toEqual([expect.stringMatching(/^Kwikspar.*−R342\.60$/)]);
    });
  });

  it("says when nothing matches", async () => {
    const user = userEvent.setup();
    await openTransactions();
    await screen.findAllByRole("link", { name: /Kwikspar/ });

    await search(user, "zzz");

    expect(await screen.findByText("No transactions match")).toBeInTheDocument();
  });
});

describe("11 Transactions: Needs a category", () => {
  it("the chip shows the count and lists only those rows", async () => {
    const user = userEvent.setup();
    const { router } = await openTransactions();

    const chip = await screen.findByRole("button", { name: "Needs a category (3)" });
    await user.click(chip);

    await waitFor(() => {
      expect(rowNames()).toHaveLength(3);
    });
    expect(chip).toHaveAttribute("aria-pressed", "true");
    expect(router.state.location.search).toEqual({ filter: "needs-category" });
  });

  it("the CHE-6 deep link opens the list with the chip on", async () => {
    const { router } = await openTransactions("/transactions/needs-category");
    expect(await screen.findByRole("button", { name: "Needs a category (3)" })).toHaveAttribute("aria-pressed", "true");
    expect(router.state.location.pathname).toBe("/transactions");
  });

  it("giving one a category updates the count live and takes it off the list", async () => {
    const user = userEvent.setup();
    await openTransactions("/transactions?filter=needs-category");
    await waitFor(() => {
      expect(rowNames()).toHaveLength(3);
    });

    await user.click(screen.getByRole("link", { name: /Sample Food Stall/ }));
    await user.click(await screen.findByRole("button", { name: "Change category" }));
    await user.click(screen.getByRole("radio", { name: "Takeaways" }));
    await user.click(screen.getByRole("button", { name: "Save category" }));
    await user.click(await screen.findByRole("button", { name: "Done" }));

    expect(await screen.findByRole("button", { name: "Needs a category (2)" })).toBeInTheDocument();
    await waitFor(() => {
      expect(rowNames()).toHaveLength(2);
    });
  });

  it("says so when everything has a category", async () => {
    const container = await createTestContainer({ seed: false });
    await container.transactions.saveAll(transactionsSampleTransactions(TEST_TODAY).filter((row) => row.categoryId !== null));
    await renderApp("/transactions?filter=needs-category", container);
    expect(await screen.findByText("Everything has a category")).toBeInTheDocument();
  });

  it("a category chip lists only that category", async () => {
    const user = userEvent.setup();
    await openTransactions();
    await user.click(await screen.findByRole("button", { name: "Electricity" }));
    await waitFor(() => {
      expect(rowNames()).toHaveLength(1);
    });
  });
});

describe("12 Transaction detail", () => {
  it("shows the merchant, date (no time on statements), amount, statement line and how it was categorised", async () => {
    await openTransactions("/transactions/txs-01");

    const sheet = await screen.findByRole("dialog", { name: "Kwikspar" });
    expect(sheet).toHaveAccessibleDescription("Wed 11 Dec 2024");
    expect(within(sheet).getByText("−R342.60")).toBeInTheDocument();
    expect(within(sheet).getByText("POS PURCHASE KWIKSPAR SAMPLE 0000*0000")).toBeInTheDocument();
    expect(within(sheet).getByText("Groceries")).toBeInTheDocument();
    expect(within(sheet).getByText(/Categorised by/)).toHaveTextContent("Categorised by rule");
  });

  it("opens from a row as a sheet over the list, and Done returns to the list", async () => {
    const user = userEvent.setup();
    const { router } = await openTransactions();
    const [row] = await screen.findAllByRole("link", { name: /Kwikspar/ });
    if (row === undefined) throw new Error("no row");

    await user.click(row);
    expect(await screen.findByRole("dialog", { name: "Kwikspar" })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Done" }));

    await waitFor(() => {
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    });
    expect(router.state.location.pathname).toBe("/transactions");
  });

  it("explains a missing transaction instead of crashing", async () => {
    await openTransactions("/transactions/does-not-exist");
    expect(await screen.findByRole("dialog", { name: "Transaction not found" })).toBeInTheDocument();
  });

  it("Android back closes the picker first, then the detail", async () => {
    const user = userEvent.setup();
    const { backStack, router } = await openTransactions("/transactions/txs-01");
    await user.click(await screen.findByRole("button", { name: "Change category" }));
    expect(screen.getByRole("dialog", { name: "Choose a category" })).toBeInTheDocument();
    expect(backStack.size).toBe(2);

    act(() => {
      backStack.handleBack();
    });
    await waitFor(() => {
      expect(screen.queryByRole("dialog", { name: "Choose a category" })).not.toBeInTheDocument();
    });
    expect(screen.getByRole("dialog", { name: "Kwikspar" })).toBeInTheDocument();

    act(() => {
      backStack.handleBack();
    });
    await waitFor(() => {
      expect(router.state.location.pathname).toBe("/transactions");
    });
  });
});

describe("13 Category picker: changing one transaction", () => {
  it("saves the new category, says you chose it, and leaves the merchant's other rows alone", async () => {
    const user = userEvent.setup();
    const { container } = await openTransactions("/transactions/txs-01");
    await user.click(await screen.findByRole("button", { name: "Change category" }));
    const picker = screen.getByRole("dialog", { name: "Choose a category" });
    expect(picker).toHaveAccessibleDescription("for Kwikspar · −R342.60");
    expect(within(picker).getByRole("radio", { name: "Groceries" })).toBeChecked();

    await user.click(within(picker).getByRole("radio", { name: "Takeaways" }));
    await user.click(within(picker).getByRole("button", { name: "Save category" }));

    const sheet = screen.getByRole("dialog", { name: "Kwikspar" });
    expect(await within(sheet).findByText("Takeaways")).toBeInTheDocument();
    expect(within(sheet).getByText(/Categorised by/)).toHaveTextContent("Categorised by you");
    expect(await container.transactions.findById("txs-01")).toMatchObject({ categoryId: "takeaways", categorySource: "user" });
    expect(await container.transactions.findById("txs-06")).toMatchObject({ categoryId: "groceries" });
  });

  it("refreshes Home's totals (its cached numbers are invalidated, not just remounted)", async () => {
    const user = userEvent.setup();
    const { router } = await renderApp("/", await sampleContainer(), { staleTime: Number.POSITIVE_INFINITY });
    const whereItWent = await screen.findByRole("heading", { level: 2, name: /Where it went/ });
    const card = whereItWent.closest("section");
    if (card === null) throw new Error("no card");
    expect(within(card).queryByText("Takeaways")).not.toBeInTheDocument();

    // The R1 500 payment that needs a category: big enough to enter Home's top five as Takeaways.
    await act(() => router.navigate({ to: "/transactions/$id", params: { id: "txs-11" } }));
    await user.click(await screen.findByRole("button", { name: "Change category" }));
    await user.click(screen.getByRole("radio", { name: "Takeaways" }));
    await user.click(screen.getByRole("button", { name: "Save category" }));
    await categorisedByYou();
    await act(() => router.navigate({ to: "/" }));

    const refreshed = (await screen.findByRole("heading", { level: 2, name: /Where it went/ })).closest("section");
    if (refreshed === null) throw new Error("no card");
    expect(await within(refreshed).findByText("Takeaways")).toBeInTheDocument();
  });

  it("still shows the changed category after the app is closed and opened again", async () => {
    const user = userEvent.setup();
    const first = await openTransactions("/transactions/txs-02");
    await user.click(await screen.findByRole("button", { name: "Change category" }));
    await user.click(screen.getByRole("radio", { name: "Takeaways" }));
    await user.click(screen.getByRole("button", { name: "Save category" }));
    await categorisedByYou();
    first.unmount();

    await renderApp("/transactions", first.container);

    const row = await screen.findByRole("link", { name: /Sample Food Stall/ });
    expect(within(row).getByText("Takeaways")).toBeInTheDocument();
  });

  it("shows an error when the category cannot be saved", async () => {
    const user = userEvent.setup();
    const container = await sampleContainer();
    await renderApp("/transactions/txs-01", {
      ...container,
      transactions: { ...container.transactions, setCategory: () => Promise.reject(new Error("disk full")) },
    });
    await user.click(await screen.findByRole("button", { name: "Change category" }));
    await user.click(screen.getByRole("radio", { name: "Takeaways" }));
    await user.click(screen.getByRole("button", { name: "Save category" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Could not save the category");
  });
});

describe("12 Apply to all <merchant> transactions", () => {
  it("is off at first and counts the merchant's transactions", async () => {
    await openTransactions("/transactions/txs-01");
    const toggle = await screen.findByRole("switch", { name: "Apply to all Kwikspar transactions" });
    expect(toggle).not.toBeChecked();
    expect(toggle).toHaveAccessibleDescription("7 transactions, now and in future imports");
  });

  it("recategorising one Kwikspar row with Apply to all updates all 7, by you, and saves a rule", async () => {
    const user = userEvent.setup();
    const { container } = await openTransactions("/transactions/txs-01");
    await user.click(await screen.findByRole("button", { name: "Change category" }));
    await user.click(screen.getByRole("radio", { name: "Takeaways" }));
    await user.click(screen.getByRole("button", { name: "Save category" }));
    await categorisedByYou();

    await user.click(screen.getByRole("switch", { name: "Apply to all Kwikspar transactions" }));

    await waitFor(() => {
      expect(screen.getByRole("switch", { name: "Apply to all Kwikspar transactions" })).toBeChecked();
    });
    const kwikspar = (await container.transactions.listNewestFirst({ limit: 50, after: null })).items.filter((row) =>
      row.description.includes("KWIKSPAR"),
    );
    expect(kwikspar).toHaveLength(KWIKSPAR_ROWS);
    expect(kwikspar.every((row) => row.categoryId === "takeaways" && row.categorySource === "user")).toBe(true);
    expect(await container.merchantRules.list()).toEqual([
      { merchantKey: "kwikspar", merchantName: "Kwikspar", categoryId: "takeaways" },
    ]);

    await user.click(screen.getByRole("button", { name: "Done" }));
    await search(user, "kwik");
    await waitFor(() => {
      expect(rowNames().filter((name) => name.includes("Takeaways"))).toHaveLength(KWIKSPAR_ROWS);
    });
  });

  it("with the switch on, a later category change moves the whole merchant", async () => {
    const user = userEvent.setup();
    const { container } = await openTransactions("/transactions/txs-01");
    await user.click(await screen.findByRole("switch", { name: "Apply to all Kwikspar transactions" }));
    await waitFor(() => {
      expect(screen.getByRole("switch", { name: "Apply to all Kwikspar transactions" })).toBeChecked();
    });

    await user.click(screen.getByRole("button", { name: "Change category" }));
    await user.click(screen.getByRole("radio", { name: "Shopping" }));
    await user.click(screen.getByRole("button", { name: "Save category" }));

    await waitFor(async () => {
      expect((await container.transactions.findById("txs-16"))?.categoryId).toBe("shopping");
    });
    expect((await container.merchantRules.findByMerchantKey("kwikspar"))?.categoryId).toBe("shopping");
  });

  it("switching it off removes the rule and keeps the categories", async () => {
    const user = userEvent.setup();
    const { container } = await openTransactions("/transactions/txs-01");
    const toggle = await screen.findByRole("switch", { name: "Apply to all Kwikspar transactions" });
    await user.click(toggle);
    await waitFor(() => {
      expect(toggle).toBeChecked();
    });

    await user.click(toggle);

    await waitFor(() => {
      expect(toggle).not.toBeChecked();
    });
    expect(await container.merchantRules.list()).toEqual([]);
    expect((await container.transactions.findById("txs-16"))?.categoryId).toBe("groceries");
  });

  it("asks for a category first on a row that needs one", async () => {
    await openTransactions("/transactions/txs-02");
    const toggle = await screen.findByRole("switch", { name: /Apply to all/ });
    expect(toggle).toBeDisabled();
    expect(toggle).toHaveAccessibleDescription("Choose a category first");
  });

  it("the next import categorises that merchant with the rule (user rules beat the dictionary)", async () => {
    const user = userEvent.setup();
    const { container } = await openTransactions("/transactions/txs-01");
    await user.click(await screen.findByRole("button", { name: "Change category" }));
    await user.click(screen.getByRole("radio", { name: "Takeaways" }));
    await user.click(screen.getByRole("button", { name: "Save category" }));
    await categorisedByYou();
    await user.click(screen.getByRole("switch", { name: "Apply to all Kwikspar transactions" }));
    await waitFor(async () => {
      expect(await container.merchantRules.list()).toHaveLength(1);
    });

    // What the import's categoriser does with a new Kwikspar row (the container builds it the same way).
    const categoriser = createImportCategoriser(await container.merchantRules.list(), container.merchants);
    const next = await categoriser.categorise({
      date: "2024-12-12",
      description: "POS PURCHASE KWIKSPAR SAMPLE 0000*0000",
      amount: { cents: -5_000 },
      balance: null,
      bankCategory: "Groceries",
      isFee: false,
    });
    expect(next).toEqual({ categoryId: "takeaways", source: "user" });
  });
});

describe("Recurring badge", () => {
  it("shows on the rows the recurring lookup reports, and only those", async () => {
    const streaming: RecurringLookup = {
      recurringAmong: (ids) => Promise.resolve(new Set(ids.filter((id) => id === "txs-09"))),
    };
    await openTransactions("/transactions", { recurringTransactions: streaming });

    const row = await screen.findByRole("link", { name: /Sample Streaming|Recurring Card Sample/i });
    expect(await within(row).findByText("Recurring")).toBeInTheDocument();
    expect(screen.getAllByText("Recurring")).toHaveLength(1);
  });

  it("shows on no row with the CHE-9 placeholder lookup", async () => {
    await openTransactions();
    await screen.findAllByRole("link", { name: /Kwikspar/ });
    expect(screen.queryByText("Recurring")).not.toBeInTheDocument();
  });
});
