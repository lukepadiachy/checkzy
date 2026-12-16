import {
  DEFAULT_PAYDAY_RULE,
  type Clock,
  type RecurringSummary,
  type RecurringSummarySource,
  type TransactionRepository,
} from "@checkzy/core";
import { act, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { homeSampleTransactions } from "../../app/dev/home-sample";
import { createTestContainer, renderApp } from "../../app/test-utils";

/* Synthetic data only (app/dev/home-sample.ts). */

/** A clock the test can move; starts on Wednesday 16 December 2026, mid-morning. */
function movableClock(start = new Date(2026, 11, 16, 10)): Clock & { set(date: Date): void } {
  let now = start;
  return {
    now: () => now,
    set(date) {
      now = date;
    },
  };
}

async function homeWithSample({
  clock = movableClock(),
  overBudget = false,
  recurring,
}: { clock?: Clock; overBudget?: boolean; recurring?: RecurringSummarySource } = {}) {
  const container = await createTestContainer({ seed: false, clock, ...(recurring ? { recurring } : {}) });
  const today = clock.now();
  const iso = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;
  await container.transactions.saveAll(homeSampleTransactions({ rule: DEFAULT_PAYDAY_RULE, today: iso, overBudget }));
  return renderApp("/", container);
}

/** The card section an element sits in, for queries scoped to one card. */
function sectionOf(element: HTMLElement) {
  const section = element.closest("section");
  if (section === null) throw new Error("not inside a section");
  return within(section);
}

async function heroCard() {
  return sectionOf(await screen.findByRole("heading", { level: 2, name: "Safe to spend" }));
}

describe("Home: empty before the first import", () => {
  it("shows Nothing to check yet, and Import statement opens Import", async () => {
    const user = userEvent.setup();
    const { router } = await renderApp("/", await createTestContainer({ seed: false }));

    expect(await screen.findByRole("heading", { level: 1, name: "Nothing to check yet" })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Import statement" }));

    expect(router.state.location.pathname).toBe("/import");
  });
});

describe("Home: loading and error", () => {
  it("shows a loading status while the cycle is worked out", async () => {
    const base = await createTestContainer({ seed: false });
    const waiting: TransactionRepository = { ...base.transactions, count: () => new Promise<number>(() => undefined) };
    await renderApp("/", await createTestContainer({ seed: false, transactions: waiting }));

    expect(await screen.findByRole("status", { name: "Loading your cycle" })).toBeInTheDocument();
  });

  it("shows an error with Try again when the database read fails", async () => {
    const user = userEvent.setup();
    const base = await createTestContainer({ seed: true });
    let fail = true;
    const flaky: TransactionRepository = {
      ...base.transactions,
      listBetween: (from, to) => (fail ? Promise.reject(new Error("disk")) : base.transactions.listBetween(from, to)),
    };
    await renderApp("/", await createTestContainer({ seed: false, transactions: flaky }));

    const alert = await screen.findByRole("alert");
    expect(within(alert).getByText("Could not work out your cycle")).toBeInTheDocument();
    fail = false;
    await user.click(within(alert).getByRole("button", { name: "Try again" }));

    expect(await screen.findByRole("heading", { level: 2, name: "Safe to spend" })).toBeInTheDocument();
  });
});

describe("Home: populated (the ticket example, 16 December, payday the 25th)", () => {
  it("shows the cycle, days to payday, what is left and safe to spend", async () => {
    await homeWithSample();

    expect(await screen.findByText("25 Nov → 24 Dec")).toBeInTheDocument();
    const hero = await heroCard();
    expect(hero.getByText("9 days to payday")).toBeInTheDocument();
    expect(hero.getByText("R143")).toBeInTheDocument();
    expect(hero.getByText("/day")).toBeInTheDocument();
    expect(hero.getByText("R1 287.00 left until payday on the 25th")).toBeInTheDocument();
    expect(hero.getByRole("meter", { name: "Spent of money in" })).toHaveAttribute(
      "aria-valuetext",
      "R17 163.00 spent of R18 450.00 in",
    );
  });

  it("shows where it went: top 5 categories plus Other, with change vs last cycle", async () => {
    await homeWithSample();
    const card = sectionOf(await screen.findByRole("heading", { name: "Where it went" }));

    expect(card.getByText("Rent & Home is your biggest category at 30%. Takeaways grew the most.")).toBeInTheDocument();
    const rows = card.getAllByRole("listitem").map((row) => row.textContent);
    expect(rows).toEqual([
      "Rent & HomeR5 200",
      "GroceriesR4 120",
      "Subscriptions▲ 3%up 3% on last cycleR2 214",
      "Takeaways▲ 38%up 38% on last cycleR2 140",
      "Transport & Fuel▼ 18%down 18% on last cycleR1 640",
      "OtherR1 849",
    ]);
  });

  it("shows the top merchants with how many times each was paid", async () => {
    await homeWithSample();
    const card = sectionOf(await screen.findByRole("heading", { name: "Top merchants" }));
    const rows = card.getAllByRole("listitem");

    expect(rows).toHaveLength(5);
    expect(rows.map((row) => row.textContent)).toEqual([
      "SpSample Property RentalsPaid onceR5 200.00",
      "ChCheckersPaid 7 timesR2 310.40",
      "UeUber EatsPaid 11 timesR1 460.00",
      "EnEngenPaid 4 timesR1 320.00",
      "TaTakealotPaid 2 timesR1 150.00",
    ]);
  });

  it("shows Capitec fees this cycle and over the last 3 months", async () => {
    await homeWithSample();
    const card = sectionOf(await screen.findByText("Capitec fees this cycle"));

    expect(card.getByText("R27.50")).toBeInTheDocument();
    expect(card.getByText("R82.50 over the last 3 months")).toBeInTheDocument();
  });

  it("has no AI summary card (CHE-11)", async () => {
    await homeWithSample();
    await heroCard();

    expect(screen.queryByText("This cycle, in short")).not.toBeInTheDocument();
  });

  it("shows the debit order callout from real detection (CHE-9) and it opens Subscriptions", async () => {
    const user = userEvent.setup();
    const { router } = await homeWithSample();

    const callout = await screen.findByRole("link", { name: /\/mo in debit orders/ });
    await user.click(callout);

    expect(router.state.location.pathname).toBe("/subscriptions");
  });
});

describe("Home: spent more than came in", () => {
  it("shows R0/day and by how much", async () => {
    await homeWithSample({ overBudget: true });
    const hero = await heroCard();

    expect(hero.getByText("R0")).toBeInTheDocument();
    expect(hero.getByTestId("left-until-payday")).toHaveTextContent(
      "R1 201.50 over: you've spent more than came in this cycle",
    );
  });
});

describe("Home: subscriptions callout", () => {
  const found: RecurringSummary = { count: 4, monthlyTotal: { cents: 221_398 }, yearlyTotal: { cents: 2_656_776 }, wentUp: 1, possibleDuplicates: 1, newCount: 1 };

  it("shows the callout when the recurring summary has items, and it opens Subscriptions", async () => {
    const user = userEvent.setup();
    const { router } = await homeWithSample({ recurring: { summarise: () => Promise.resolve(found) } });

    const link = await screen.findByRole("link", { name: /R2 213.98\/mo in debit orders/ });
    expect(link).toHaveTextContent("1 went up · 1 possible duplicate · 1 new");
    await user.click(link);

    expect(router.state.location.pathname).toBe("/subscriptions");
  });

  it("stays hidden when the summary is empty", async () => {
    await homeWithSample({ recurring: { summarise: () => Promise.resolve({ ...found, count: 0 }) } });
    await heroCard();

    expect(screen.queryByText(/in debit orders/)).not.toBeInTheDocument();
  });
});

describe("Home: a new cycle starts on payday", () => {
  it("shows 25 Dec → 24 Jan on payday", async () => {
    await homeWithSample({ clock: movableClock(new Date(2026, 11, 25, 9)) });

    expect(await screen.findByText("25 Dec → 24 Jan")).toBeInTheDocument();
  });

  it("moves to the new cycle when the app comes back after midnight, without a remount", async () => {
    const clock = movableClock(new Date(2026, 11, 24, 23, 50));
    await homeWithSample({ clock });
    expect(await screen.findByText("25 Nov → 24 Dec")).toBeInTheDocument();

    clock.set(new Date(2026, 11, 25, 7, 0));
    act(() => {
      document.dispatchEvent(new Event("visibilitychange"));
    });

    expect(await screen.findByText("25 Dec → 24 Jan")).toBeInTheDocument();
    expect((await heroCard()).getByText("31 days to payday")).toBeInTheDocument();
  });
});
