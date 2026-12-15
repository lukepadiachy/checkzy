import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { renderApp } from "./test-utils";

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
    renderApp();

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
    renderApp(tab === "Home" ? "/settings" : "/");
    await screen.findByRole("navigation", { name: "Main" });

    await user.click(screen.getByRole("link", { name: tab }));

    expect(await screen.findByRole("heading", { level: 1, name: heading })).toBeInTheDocument();
    expectOnlyActiveTab(tab);
  });

  it("keeps Transactions highlighted on a transaction's detail screen", async () => {
    renderApp("/transactions/sample-1");

    expect(await screen.findByRole("heading", { level: 1, name: "Sample Grocer" })).toBeInTheDocument();
    expectOnlyActiveTab("Transactions");
  });
});

describe("Transactions placeholder flow", () => {
  it("groups the sample rows under labelled day sections", async () => {
    renderApp("/transactions");

    const day = await screen.findByRole("region", { name: "Wed 11 Dec" });
    expect(within(day).getByRole("link", { name: /Sample Grocer/ })).toBeInTheDocument();
  });

  it("opens a row's detail, and the header back button returns to the list", async () => {
    const user = userEvent.setup();
    renderApp("/transactions");

    await user.click(await screen.findByRole("link", { name: /Sample Grocer/ }));
    expect(await screen.findByRole("heading", { level: 1, name: "Sample Grocer" })).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Back to Transactions" }));
    expect(await screen.findByRole("heading", { level: 1, name: "Transactions" })).toBeInTheDocument();
  });

  it("closes the category sheet on Android back and stays on the detail screen", async () => {
    const user = userEvent.setup();
    const { router, backStack } = renderApp("/transactions/sample-1");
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

  it("saves a new category from the sheet", async () => {
    const user = userEvent.setup();
    renderApp("/transactions/sample-2");
    expect(await screen.findByText("Needs a category")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Change category" }));
    await user.click(screen.getByRole("radio", { name: "Takeaways" }));
    await user.click(screen.getByRole("button", { name: "Save category" }));

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(screen.getByText("Takeaways")).toBeInTheDocument();
  });

  it("explains a missing transaction instead of crashing", async () => {
    renderApp("/transactions/does-not-exist");

    expect(await screen.findByRole("heading", { level: 1, name: "Transaction not found" })).toBeInTheDocument();
  });
});
