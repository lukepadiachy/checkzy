import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { createTestContainer, renderApp } from "./test-utils";

const TAB_NAMES = ["Home", "Transactions", "Subscriptions", "Settings"] as const;

function expectOnlyActiveTab(active: (typeof TAB_NAMES)[number]) {
  const nav = screen.getByRole("navigation", { name: "Main" });
  for (const name of TAB_NAMES) {
    const link = within(nav).getByRole("link", { name });
    if (name === active) expect(link).toHaveAttribute("aria-current", "page");
    else expect(link).not.toHaveAttribute("aria-current");
  }
}

describe("App shell", () => {
  it("shows the branded Home screen with Home highlighted", async () => {
    await renderApp();

    expect(await screen.findByRole("heading", { level: 1, name: "Checkzy" })).toBeInTheDocument();
    expect(screen.getByText("Check where your money goes.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Import a statement" })).toBeInTheDocument();
    expectOnlyActiveTab("Home");
  });

  it.each([
    ["Transactions", "Transactions"],
    ["Subscriptions", "Subscriptions"],
    ["Settings", "Settings"],
    ["Home", "Checkzy"],
  ] as const)("moves to %s and highlights only that tab", async (tab, heading) => {
    const user = userEvent.setup();
    await renderApp(tab === "Home" ? "/settings" : "/");
    await screen.findByRole("navigation", { name: "Main" });

    await user.click(screen.getByRole("link", { name: tab }));

    expect(await screen.findByRole("heading", { level: 1, name: heading })).toBeInTheDocument();
    expectOnlyActiveTab(tab);
  });

  it("keeps Transactions highlighted on a transaction's detail screen", async () => {
    await renderApp("/transactions/sample-1");

    expect(await screen.findByRole("heading", { level: 1, name: "Sample Grocer" })).toBeInTheDocument();
    expectOnlyActiveTab("Transactions");
  });
});

describe("Transactions flow", () => {
  it("groups the stored rows under labelled day sections, newest first", async () => {
    await renderApp("/transactions");

    const day = await screen.findByRole("region", { name: "Wed 11 Dec" });
    expect(within(day).getByRole("link", { name: /Sample Grocer/ })).toBeInTheDocument();
  });

  it("opens a row's detail, and the header back button returns to the list", async () => {
    const user = userEvent.setup();
    await renderApp("/transactions");

    await user.click(await screen.findByRole("link", { name: /Sample Grocer/ }));
    expect(await screen.findByRole("heading", { level: 1, name: "Sample Grocer" })).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Back to Transactions" }));
    expect(await screen.findByRole("heading", { level: 1, name: "Transactions" })).toBeInTheDocument();
  });

  it("closes the category sheet on Android back and stays on the detail screen", async () => {
    const user = userEvent.setup();
    const { router, backStack } = await renderApp("/transactions/sample-1");
    await user.click(await screen.findByRole("button", { name: "Change category" }));
    expect(screen.getByRole("dialog", { name: "Choose a category" })).toBeInTheDocument();
    expect(backStack.size).toBe(1);

    await user.click(screen.getByRole("radio", { name: "Takeaways" }));
    // Simulates the hardware back press: the bridge asks the back stack first.
    expect(backStack.handleBack()).toBe(true);

    expect(await screen.findByRole("heading", { level: 1, name: "Sample Grocer" })).toBeInTheDocument();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(router.state.location.pathname).toBe("/transactions/sample-1");
    expect(backStack.size).toBe(0);
    // Back discards the unsaved choice.
    expect(screen.getByText("Groceries")).toBeInTheDocument();
  });

  it("saves a new category to the database from the sheet", async () => {
    const user = userEvent.setup();
    const { container } = await renderApp("/transactions/sample-2");
    expect(await screen.findByText("Needs a category")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Change category" }));
    await user.click(screen.getByRole("radio", { name: "Takeaways" }));
    await user.click(screen.getByRole("button", { name: "Save category" }));

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(await screen.findByText("Takeaways")).toBeInTheDocument();
    expect((await container.transactions.findById("sample-2"))?.categoryId).toBe("takeaways");
  });

  it("still shows the changed category after the app is closed and opened again", async () => {
    const user = userEvent.setup();
    const first = await renderApp("/transactions/sample-2");
    await user.click(await screen.findByRole("button", { name: "Change category" }));
    await user.click(screen.getByRole("radio", { name: "Takeaways" }));
    await user.click(screen.getByRole("button", { name: "Save category" }));
    await screen.findByText("Takeaways");
    first.unmount();

    // Same database, fresh app: nothing cached in memory.
    await renderApp("/transactions", first.container);

    const row = await screen.findByRole("link", { name: /SAMPLE FOOD 0000/ });
    expect(within(row).getByText("Takeaways")).toBeInTheDocument();
  });

  it("explains a missing transaction instead of crashing", async () => {
    await renderApp("/transactions/does-not-exist");

    expect(await screen.findByRole("heading", { level: 1, name: "Transaction not found" })).toBeInTheDocument();
  });
});

describe("Transactions screen states", () => {
  it("shows the empty state when nothing has been imported", async () => {
    await renderApp("/transactions", await createTestContainer({ seed: false }));

    expect(await screen.findByText("No transactions yet")).toBeInTheDocument();
  });

  it("shows a loading state while the database opens", async () => {
    const container = await createTestContainer();
    await renderApp(
      "/transactions",
      { ...container, transactions: { ...container.transactions, listNewestFirst: () => new Promise(() => undefined) } },
    );

    expect(await screen.findByRole("status")).toHaveTextContent("Loading your transactions");
  });

  it("shows an error with a retry that recovers", async () => {
    const user = userEvent.setup();
    const container = await createTestContainer();
    let fail = true;
    const listNewestFirst: typeof container.transactions.listNewestFirst = (options) =>
      fail ? Promise.reject(new Error("database locked")) : container.transactions.listNewestFirst(options);
    await renderApp("/transactions", { ...container, transactions: { ...container.transactions, listNewestFirst } });

    expect(await screen.findByRole("alert")).toHaveTextContent("Could not load your transactions");
    fail = false;
    await user.click(screen.getByRole("button", { name: "Try again" }));

    expect(await screen.findByRole("link", { name: /Sample Grocer/ })).toBeInTheDocument();
  });

  it("pages older transactions in on demand", async () => {
    const user = userEvent.setup();
    const container = await createTestContainer({ seed: false });
    await container.transactions.saveAll(
      Array.from({ length: 60 }, (_, index) => ({
        id: `p-${String(index).padStart(2, "0")}`,
        date: "2024-12-01",
        description: `SAMPLE ROW ${String(index).padStart(2, "0")}`,
        amount: { cents: -100 },
        balance: null,
        categoryId: null,
        statementId: null,
      })),
    );
    await renderApp("/transactions", container);
    expect(await screen.findByRole("link", { name: /SAMPLE ROW 59/ })).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /SAMPLE ROW 00/ })).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Show older transactions" }));

    expect(await screen.findByRole("link", { name: /SAMPLE ROW 00/ })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Show older transactions" })).not.toBeInTheDocument();
  });
});
