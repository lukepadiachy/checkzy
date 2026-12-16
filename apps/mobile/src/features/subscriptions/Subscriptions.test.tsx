import { DEFAULT_PAYDAY_RULE, type Clock, type SubscriptionHunter } from "@checkzy/core";
import { act, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { SUBSCRIPTIONS_SAMPLE_STATES, subscriptionsSampleTransactions } from "../../app/dev/subscriptions-sample";
import { createTestContainer, fakeReminders, renderApp } from "../../app/test-utils";

// Synthetic data only (app/dev/subscriptions-sample.ts).

/** Wednesday 16 December 2026, payday the 25th: the cycle is 25 Nov to 24 Dec. */
const clock: Clock = { now: () => new Date(2026, 11, 16, 10) };

async function sampleContainer(reminders = fakeReminders()) {
  const container = await createTestContainer({ seed: false, clock, reminders: reminders.scheduler });
  await container.transactions.saveAll(subscriptionsSampleTransactions("2026-12-16", DEFAULT_PAYDAY_RULE));
  for (const state of SUBSCRIPTIONS_SAMPLE_STATES) await container.subscriptionStates.save(state);
  return container;
}

async function openList(reminders = fakeReminders()) {
  const container = await sampleContainer(reminders);
  return { ...(await renderApp("/subscriptions", container)), reminders };
}

function listSection(name: RegExp) {
  const heading = screen.getByRole("heading", { level: 2, name });
  const element = heading.closest("section");
  if (element === null) throw new Error("not in a section");
  return within(element);
}

async function monthlyTotal() {
  return (await screen.findByTestId("monthly-total")).textContent;
}

describe("14 Subscriptions: states", () => {
  it("shows a loading status while detection runs", async () => {
    const base = await createTestContainer({ seed: false, clock });
    const waiting: SubscriptionHunter = { ...base.subscriptions, overview: () => new Promise(() => undefined) };
    await renderApp("/subscriptions", await createTestContainer({ seed: false, clock, subscriptions: waiting }));
    expect(await screen.findByRole("status", { name: "Looking for subscriptions" })).toBeInTheDocument();
  });

  it("shows an error with Try again, which recovers", async () => {
    const user = userEvent.setup();
    const container = await sampleContainer();
    let fail = true;
    const flaky: SubscriptionHunter = {
      ...container.subscriptions,
      overview: () => (fail ? Promise.reject(new Error("disk")) : container.subscriptions.overview()),
    };
    await renderApp("/subscriptions", { ...container, subscriptions: flaky });

    expect(await screen.findByRole("alert")).toHaveTextContent("Could not check for subscriptions");
    fail = false;
    await user.click(screen.getByRole("button", { name: "Try again" }));
    expect(await monthlyTotal()).toBe("R2 213.98");
  });

  it("is empty before anything recurring is found, with Import statement", async () => {
    const user = userEvent.setup();
    const { router } = await renderApp("/subscriptions", await createTestContainer({ clock }));
    expect(await screen.findByRole("heading", { name: "No subscriptions or debit orders found" })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Import statement" }));
    expect(router.state.location.pathname).toBe("/import");
  });
});

describe("14 Subscriptions: populated", () => {
  it("totals: R2 213.98 a month, R26 567.76 a year, 9 active", async () => {
    await openList();
    expect(await monthlyTotal()).toBe("R2 213.98");
    expect(screen.getByText("R26 567.76 a year · 9 active")).toBeInTheDocument();
    expect(screen.getByText("Virgin Active, DStv and Vodacom make up 71% of it.")).toBeInTheDocument();
  });

  it("Needs attention shows the four labels from the ticket", async () => {
    await openList();
    await monthlyTotal();
    const attention = listSection(/Needs attention · 4/);
    expect(attention.getByRole("link", { name: /Virgin Active.*Up from R629.00 in November.*Went up R60/ })).toBeInTheDocument();
    expect(attention.getByRole("link", { name: /Spotify ×2.*2 charges of R69.99 on 3 Dec\. Two accounts\?.*Possible duplicate.*R139.98/ })).toBeInTheDocument();
    expect(attention.getByRole("link", { name: /AppleCom Bill.*First charged on 28 Nov.*New this month/ })).toBeInTheDocument();
    expect(attention.getByRole("link", { name: /Showmax.*Charged every month since July.*Check it/ })).toBeInTheDocument();
  });

  it("Active lists the quiet ones by next charge; Checkers (one-off shopping) is nowhere", async () => {
    await openList();
    await monthlyTotal();
    const active = listSection(/Active · 4/);
    const names = active.getAllByRole("link").map((link) => link.textContent);
    expect(names[0]).toMatch(/Netflix.*Monthly · next 18 Dec/);
    expect(names[1]).toMatch(/Vodacom.*Debit order · next 28 Dec/);
    expect(screen.queryByText(/Checkers/)).not.toBeInTheDocument();
  });

  it("Cancelled or ignored shows Planet Fitness struck through, out of the totals", async () => {
    await openList();
    await monthlyTotal();
    const inactive = listSection(/Cancelled or ignored · 1/);
    expect(inactive.getByRole("link", { name: /Planet Fitness.*Cancelled · last charged 3 Aug.*Was ?R349.00/ })).toBeInTheDocument();
  });
});

describe("15 Subscription detail", () => {
  it("shows the price, price history, why it's recurring, every charge and the next charge", async () => {
    const user = userEvent.setup();
    await openList();
    await user.click(await screen.findByRole("link", { name: /Virgin Active/ }));

    expect(await screen.findByRole("heading", { level: 1, name: "Virgin Active" })).toBeInTheDocument();
    expect(screen.getByText("Debit order · next expected 1 Jan")).toBeInTheDocument();
    expect(screen.getByText("▲ R60 since Nov")).toBeInTheDocument();
    const history = within(screen.getByRole("region", { name: "Price history" }));
    expect(history.getByText("Went from R629.00 to R689.00 in November (+9.5%).")).toBeInTheDocument();
    expect(history.getAllByRole("listitem").map((bar) => bar.getAttribute("aria-label"))).toEqual([
      "Jul: R629.00",
      "Aug: R629.00",
      "Sep: R629.00",
      "Oct: R629.00",
      "Nov: R689.00",
      "Dec: R689.00",
    ]);
    const reasons = within(screen.getByRole("region", { name: "Why we think it's recurring" }));
    expect(reasons.getByText("Same merchant every month for 6 months")).toBeInTheDocument();
    expect(reasons.getByText("Marked as a debit order on your statement")).toBeInTheDocument();
    const charges = within(screen.getByRole("region", { name: "Charges" })).getAllByRole("listitem");
    expect(charges).toHaveLength(6);
    expect(charges[0]).toHaveTextContent("1 Dec 2026−R689.00");
  });

  it("Mark as cancelled moves it to Cancelled or ignored and the monthly total drops by R689", async () => {
    const user = userEvent.setup();
    const { router } = await openList();
    expect(await monthlyTotal()).toBe("R2 213.98");
    await user.click(screen.getByRole("link", { name: /Virgin Active/ }));
    await user.click(await screen.findByRole("button", { name: "Mark as cancelled" }));
    expect(await screen.findByRole("button", { name: "Restore to active" })).toBeInTheDocument();

    act(() => {
      router.history.back();
    });
    await waitFor(async () => {
      expect(await monthlyTotal()).toBe("R1 524.98");
    });
    expect(listSection(/Cancelled or ignored · 2/).getByRole("link", { name: /Virgin Active.*Cancelled/ })).toBeInTheDocument();
  });

  it("Ignore removes it from the list and totals; Restore brings it back", async () => {
    const user = userEvent.setup();
    const { router } = await openList();
    await user.click(await screen.findByRole("link", { name: /Netflix/ }));
    await user.click(await screen.findByRole("button", { name: "Ignore" }));
    await screen.findByRole("button", { name: "Restore to active" });
    act(() => {
      router.history.back();
    });
    await waitFor(async () => {
      expect(await monthlyTotal()).toBe("R2 014.98");
    });
    expect(listSection(/Cancelled or ignored · 2/).getByRole("link", { name: /Netflix.*Ignored/ })).toBeInTheDocument();

    await user.click(screen.getByRole("link", { name: /Netflix.*Ignored/ }));
    await user.click(await screen.findByRole("button", { name: "Restore to active" }));
    await screen.findByRole("button", { name: "Ignore" });
    act(() => {
      router.history.back();
    });
    await waitFor(async () => {
      expect(await monthlyTotal()).toBe("R2 213.98");
    });
  });

  it("survives a restart: the choice is saved", async () => {
    const user = userEvent.setup();
    const container = await sampleContainer();
    const first = await renderApp("/subscriptions/dstv", container);
    await user.click(await screen.findByRole("button", { name: "Ignore" }));
    await screen.findByRole("button", { name: "Restore to active" });
    first.unmount();

    await renderApp("/subscriptions", container);
    expect(await monthlyTotal()).toBe("R1 734.98");
  });
});

describe("15 Subscription detail: reminder toggle", () => {
  it("turning it on asks for permission, then schedules 2 days before the next charge", async () => {
    const user = userEvent.setup();
    const reminders = fakeReminders("prompt", "granted");
    await renderApp("/subscriptions/virgin%20active", await sampleContainer(reminders));
    const toggle = await screen.findByRole("switch", { name: "Remind me 2 days before the next charge" });
    expect(toggle).toHaveAttribute("aria-checked", "false");

    await user.click(toggle);

    await waitFor(() => {
      expect(toggle).toHaveAttribute("aria-checked", "true");
    });
    expect(reminders.state.prompts).toBe(1);
    expect(reminders.state.scheduled.map((item) => [item.subscriptionId, item.chargeDate])).toEqual([["virgin active", "2027-01-01"]]);
    expect(reminders.state.scheduled[0]?.at).toEqual(new Date(2026, 11, 30, 9));
    expect(toggle).toHaveAccessibleDescription("You'll get a notification on 30 Dec, on your phone only.");

    await user.click(toggle);
    await waitFor(() => {
      expect(toggle).toHaveAttribute("aria-checked", "false");
    });
    expect(reminders.state.scheduled).toEqual([]);
  });

  it("explains, and stays off, when notifications are refused", async () => {
    const user = userEvent.setup();
    const reminders = fakeReminders("prompt", "denied");
    await renderApp("/subscriptions/virgin%20active", await sampleContainer(reminders));
    const toggle = await screen.findByRole("switch", { name: "Remind me 2 days before the next charge" });

    await user.click(toggle);

    await waitFor(() => {
      expect(toggle).toHaveAccessibleDescription(/Notifications are off for Checkzy, so it can't remind you/);
    });
    expect(toggle).toHaveAttribute("aria-checked", "false");
    expect(reminders.state.scheduled).toEqual([]);
    // Android has said no for good: a second tap does not prompt again.
    await user.click(toggle);
    await waitFor(() => {
      expect(toggle).not.toBeDisabled();
    });
    expect(reminders.state.prompts).toBe(1);
  });

  it("in the browser the toggle is off and explains reminders are phone-only", async () => {
    const reminders = fakeReminders("unsupported");
    await renderApp("/subscriptions/virgin%20active", await sampleContainer(reminders));
    const toggle = await screen.findByRole("switch", { name: "Remind me 2 days before the next charge" });
    await waitFor(() => {
      expect(toggle).toBeDisabled();
    });
    expect(toggle).toHaveAccessibleDescription("Reminders work in the Checkzy app on your phone, not in the browser.");
  });

  it("cancelling a subscription cancels its reminder", async () => {
    const user = userEvent.setup();
    const reminders = fakeReminders("granted");
    const container = await sampleContainer(reminders);
    await container.subscriptionStates.save({ id: "virgin active", status: "active", reminder: true });
    await renderApp("/subscriptions/virgin%20active", container);
    await waitFor(() => {
      expect(reminders.state.scheduled.map((item) => item.subscriptionId)).toEqual(["virgin active"]);
    });

    await user.click(await screen.findByRole("button", { name: "Mark as cancelled" }));

    await waitFor(() => {
      expect(reminders.state.scheduled).toEqual([]);
    });
  });
});

describe("reminder notification", () => {
  it("tapping it opens that subscription's detail; back goes to the list", async () => {
    const user = userEvent.setup();
    const reminders = fakeReminders("granted");
    const { router } = await renderApp("/", await sampleContainer(reminders));
    await screen.findByRole("heading", { level: 2, name: "Safe to spend" });

    act(() => {
      reminders.tap("dstv");
    });

    expect(await screen.findByRole("heading", { level: 1, name: "DStv" })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe("/subscriptions/dstv");
    await user.click(screen.getByRole("button", { name: "Subscriptions" }));
    await waitFor(() => {
      expect(router.state.location.pathname).not.toBe("/subscriptions/dstv");
    });
  });

  it("opened cold from a notification, back goes to the list instead of leaving", async () => {
    const user = userEvent.setup();
    const { router } = await renderApp("/subscriptions/dstv", await sampleContainer());
    await user.click(await screen.findByRole("button", { name: "Subscriptions" }));
    await waitFor(() => {
      expect(router.state.location.pathname).toBe("/subscriptions");
    });
  });

  it("an id that is no longer detected says so", async () => {
    await renderApp("/subscriptions/gone", await sampleContainer());
    expect(await screen.findByRole("heading", { level: 1, name: "Not found any more" })).toBeInTheDocument();
  });
});

describe("wired into earlier screens", () => {
  it("Home's callout shows the monthly total and the flags, and opens Subscriptions", async () => {
    const user = userEvent.setup();
    const { router } = await renderApp("/", await sampleContainer());
    const callout = await screen.findByRole("link", { name: /R2 213.98\/mo in debit orders.*1 went up · 1 possible duplicate · 1 new/ });
    await user.click(callout);
    expect(router.state.location.pathname).toBe("/subscriptions");
  });

  it("Transactions shows the Recurring badge on subscription charges only", async () => {
    await renderApp("/transactions", await sampleContainer());
    const spotify = await screen.findAllByRole("link", { name: /Spotify/ });
    await waitFor(() => {
      expect(within(spotify[0] ?? document.body).getByText("Recurring")).toBeInTheDocument();
    });
    const checkers = screen.getAllByRole("link", { name: /Checkers/ });
    expect(within(checkers[0] ?? document.body).queryByText("Recurring")).not.toBeInTheDocument();
  });
});
