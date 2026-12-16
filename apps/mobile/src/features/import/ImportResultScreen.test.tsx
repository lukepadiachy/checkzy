import type { ImportSummary } from "@checkzy/core";
import { createMemoryHistory, createRootRoute, createRouter, RouterProvider } from "@tanstack/react-router";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { recurringNews } from "./format";
import { ImportResultScreen } from "./ImportResultScreen";

// Invented sample numbers only.

const SUMMARY: ImportSummary = {
  statement: {
    id: "st_sample",
    bankId: "capitec",
    periodStart: "2026-09-11",
    periodEnd: "2026-12-11",
    importedAt: "2026-12-16T08:00:00.000Z",
    accountRef: null,
    fileSha256: null,
    transactionCount: 612,
  },
  bankName: "Capitec",
  transactionCount: 612,
  newTransactionCount: 612,
  moneyIn: { cents: 5_535_000 },
  moneyOut: { cents: -5_380_620 },
  fees: { cents: -8_250 },
  categorisedCount: 612,
  recurring: { count: 9, monthlyTotal: { cents: 221_398 }, yearlyTotal: { cents: 2_656_776 }, wentUp: 1, possibleDuplicates: 1, newCount: 0 },
};

function renderResult(summary: ImportSummary, onSee = vi.fn()) {
  const router = createRouter({
    routeTree: createRootRoute({ component: () => <ImportResultScreen summary={summary} onDone={vi.fn()} onSeeSubscriptions={onSee} /> }),
    history: createMemoryHistory(),
  });
  render(<RouterProvider router={router} />);
  return onSee;
}

describe("07 Import result: debit-order card", () => {
  it("shows what was found, per month and per year, and See them opens Subscriptions", async () => {
    const user = userEvent.setup();
    const onSee = renderResult(SUMMARY);
    const card = await screen.findByRole("region", { name: "We found 9 debit orders and subscriptions" });
    expect(card).toHaveTextContent("R2 213.98/month");
    expect(card).toHaveTextContent("That's R26 567.76 a year. 1 went up, and 1 looks like a duplicate.");
    await user.click(screen.getByRole("button", { name: "See them" }));
    expect(onSee).toHaveBeenCalledOnce();
  });

  it("has no card when nothing recurring was found", async () => {
    renderResult({ ...SUMMARY, recurring: null });
    expect(await screen.findByText("Sharp, all imported.")).toBeInTheDocument();
    expect(screen.queryByText(/We found/)).not.toBeInTheDocument();
  });

  it("words the news for any mix of flags", () => {
    const base = SUMMARY.recurring ?? { count: 0, monthlyTotal: { cents: 0 }, yearlyTotal: { cents: 0 }, wentUp: 0, possibleDuplicates: 0, newCount: 0 };
    expect(recurringNews({ ...base, wentUp: 0, possibleDuplicates: 0 })).toBe("");
    expect(recurringNews({ ...base, possibleDuplicates: 0 })).toBe(" 1 went up.");
    expect(recurringNews({ ...base, wentUp: 2, possibleDuplicates: 2, newCount: 1 })).toBe(" 2 went up, 2 look like duplicates, and 1 is new.");
  });
});
