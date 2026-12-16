import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { createTestContainer, renderApp } from "../test-utils";

describe("Developer tools on Settings (dev builds)", () => {
  it("loads the readable sample rows and records it in settings", async () => {
    const user = userEvent.setup();
    const { container } = await renderApp("/settings", await createTestContainer({ seed: false }));
    const panel = await screen.findByRole("region", { name: "Developer tools" });
    expect(await within(panel).findByText("16")).toBeInTheDocument(); // categories

    await user.click(within(panel).getByRole("button", { name: "Load sample rows" }));

    expect(await within(panel).findByText("Loaded 9 sample rows")).toBeInTheDocument();
    expect(await container.transactions.count()).toBe(9);
    expect(await container.settings.get("dev.sampleData")).toBe("readable");
    expect(await within(panel).findByText("readable")).toBeInTheDocument();
  });

  // CHE-16: below ten buttons the result was off-screen on a phone, so a tap seemed to do nothing.
  it("shows the result under the summary, above the action buttons", async () => {
    const user = userEvent.setup();
    await renderApp("/settings", await createTestContainer({ seed: false }));
    const panel = await screen.findByRole("region", { name: "Developer tools" });

    await user.click(within(panel).getByRole("button", { name: "Load sample rows" }));

    const status = await within(panel).findByRole("status");
    expect(status).toHaveTextContent("Loaded 9 sample rows");
    const firstButton = within(panel).getByRole("button", { name: "Load sample rows" });
    expect(status.compareDocumentPosition(firstButton) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it("loads the Home sample (three synthetic cycles) for the payday in settings", async () => {
    const user = userEvent.setup();
    const { container } = await renderApp("/settings", await createTestContainer({ seed: false }));
    const panel = await screen.findByRole("region", { name: "Developer tools" });

    await user.click(within(panel).getByRole("button", { name: "Load Home sample" }));

    expect(await within(panel).findByText(/^Loaded \d+ Home sample rows$/)).toBeInTheDocument();
    expect(await container.settings.get("dev.sampleData")).toBe("home");
  });

  it("adds a synthetic statement ending today, keeping the rows already there (CHE-14)", async () => {
    const user = userEvent.setup();
    const { container } = await renderApp("/settings", await createTestContainer({ seed: true }));
    const panel = await screen.findByRole("region", { name: "Developer tools" });

    await user.click(within(panel).getByRole("button", { name: "Load sample statement ending today" }));

    expect(await within(panel).findByText("Loaded a sample statement ending today (3 rows)")).toBeInTheDocument();
    const [statement] = await container.statements.list();
    expect(statement).toMatchObject({ periodStart: "2024-12-05", periodEnd: "2024-12-11", transactionCount: 3 });
    expect(await container.transactions.count()).toBe(9 + 3);
  });

  it("times the queries and lists each one", async () => {
    const user = userEvent.setup();
    await renderApp("/settings");
    const panel = await screen.findByRole("region", { name: "Developer tools" });

    await user.click(within(panel).getByRole("button", { name: "Time queries" }));

    const table = await within(panel).findByRole("table", { name: "Query timings in milliseconds" });
    expect(within(table).getByText("Home: this month summary")).toBeInTheDocument();
    expect(within(table).getByText("Transactions: newest 50")).toBeInTheDocument();
  });
});
