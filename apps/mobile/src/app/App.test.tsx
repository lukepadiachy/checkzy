import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { createTestContainer, renderApp } from "./test-utils";

const TAB_NAMES = ["Home", "Transactions", "Subscriptions", "Settings"] as const;

function expectOnlyActiveTab(active: (typeof TAB_NAMES)[number]) {
  // hidden: a sheet makes the page behind it inert (aria-hidden), and the tab bar is still drawn.
  const nav = screen.getByRole("navigation", { name: "Main", hidden: true });
  for (const name of TAB_NAMES) {
    const link = within(nav).getByRole("link", { name, hidden: true });
    if (name === active) expect(link).toHaveAttribute("aria-current", "page");
    else expect(link).not.toHaveAttribute("aria-current");
  }
}

describe("App shell", () => {
  it("shows the empty Home screen with Home highlighted", async () => {
    await renderApp("/", await createTestContainer({ seed: false }));

    expect(await screen.findByRole("heading", { level: 1, name: "Nothing to check yet" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Import statement" })).toBeInTheDocument();
    expectOnlyActiveTab("Home");
  });

  it.each([
    ["Transactions", "Transactions"],
    ["Subscriptions", "Subscriptions"],
    ["Settings", "Settings"],
    ["Home", "Home"],
  ] as const)("moves to %s and highlights only that tab", async (tab, heading) => {
    const user = userEvent.setup();
    await renderApp(tab === "Home" ? "/settings" : "/");
    await screen.findByRole("navigation", { name: "Main" });

    await user.click(screen.getByRole("link", { name: tab }));

    expect(await screen.findByRole("heading", { level: 1, name: heading })).toBeInTheDocument();
    expectOnlyActiveTab(tab);
  });

  it("keeps Transactions highlighted on a transaction's detail sheet", async () => {
    await renderApp("/transactions/sample-1");

    expect(await screen.findByRole("dialog", { name: "Sample Grocer" })).toBeInTheDocument();
    expectOnlyActiveTab("Transactions");
  });
});

