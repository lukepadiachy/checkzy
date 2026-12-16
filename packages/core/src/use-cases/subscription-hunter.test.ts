import { describe, expect, it, vi } from "vitest";
import { isoDate } from "../domain/calendar";
import { money } from "../domain/money";
import type { Charge } from "../domain/recurring";
import type { SubscriptionState } from "../domain/subscriptions";
import { tx } from "../domain/testing";
import type { ChargeHistory } from "../ports/charge-history";
import type { MerchantNormaliser } from "../ports/merchant-normaliser";
import type { Reminder, ReminderPermission, ReminderScheduler } from "../ports/reminder-scheduler";
import type { SettingsRepository } from "../ports/settings-repository";
import type { SubscriptionStateRepository } from "../ports/subscription-state-repository";
import { remindersFor, setSubscriptionReminder, setSubscriptionStatus, syncReminders } from "./subscription-actions";
import { createSubscriptionHunter, toCharge } from "./subscription-hunter";

// Invented sample data only.

const merchants: MerchantNormaliser = { merchantName: (description) => description.replace(/^[A-Za-z ]+: /, "") };

function monthlyCharges(merchantKey: string, description: string, day: number, cents: number, months = [7, 8, 9, 10, 11, 12]): Charge[] {
  return months.map((month) => ({
    id: `${merchantKey}-${String(month)}`,
    date: isoDate(2026, month, day),
    amount: money(-cents),
    description,
    categoryId: "subscriptions",
    merchantKey,
  }));
}

const HISTORY: Charge[] = [
  ...monthlyCharges("showmax", "Recurring Card Purchase: Showmax", 5, 9_900),
  ...monthlyCharges("dstv", "Debit Order: DStv", 2, 47_900, [7, 9, 10, 11, 12]),
];

function fakeHistory(charges: readonly Charge[] = HISTORY) {
  const history = {
    revisionValue: 1,
    chargesSince: vi.fn<ChargeHistory["chargesSince"]>((from) => Promise.resolve(charges.filter((charge) => charge.date >= from))),
    revision: () => Promise.resolve(history.revisionValue),
  };
  return history;
}

function fakeStates(initial: readonly SubscriptionState[] = []): SubscriptionStateRepository {
  const rows = new Map(initial.map((state) => [state.id, state]));
  return {
    list: () => Promise.resolve([...rows.values()]),
    find: (id) => Promise.resolve(rows.get(id) ?? null),
    save: (state) => {
      rows.set(state.id, state);
      return Promise.resolve();
    },
    deleteAll: () => {
      rows.clear();
      return Promise.resolve();
    },
  };
}

const settings: SettingsRepository = { get: () => Promise.resolve(null), set: () => Promise.resolve() };
const clockAt = (date: Date) => ({ now: () => date });
const DEC_16 = new Date(2026, 11, 16, 10);

function setup(options: { history?: ChargeHistory; states?: SubscriptionStateRepository } = {}) {
  const history = options.history ?? fakeHistory();
  const states = options.states ?? fakeStates();
  const hunter = createSubscriptionHunter({ history, states, settings, clock: clockAt(DEC_16), merchants });
  return { hunter, history, states };
}

function fakeScheduler(permission: ReminderPermission, afterPrompt: ReminderPermission = permission) {
  const scheduled: (readonly Reminder[])[] = [];
  const requestPermission = vi.fn(() => Promise.resolve(afterPrompt));
  const scheduler: ReminderScheduler = {
    permission: () => Promise.resolve(permission),
    requestPermission,
    replaceAll: (reminders) => {
      scheduled.push(reminders);
      return Promise.resolve();
    },
    listenForOpens: () => Promise.resolve(() => undefined),
  };
  return { scheduler, scheduled, requestPermission };
}

describe("subscription hunter", () => {
  it("lists what it detects, with names from the normaliser", async () => {
    const { hunter } = setup();
    const overview = await hunter.overview();
    expect([...overview.needsAttention, ...overview.active].map((item) => item.name).sort()).toEqual(["DStv", "Showmax"]);
    expect(overview.monthlyTotal.cents).toBe(9_900 + 47_900);
  });

  it("detects once per revision: Home, Subscriptions and the badges share one run", async () => {
    const history = fakeHistory();
    const { hunter } = setup({ history });
    await Promise.all([hunter.overview(), hunter.summarise(), hunter.recurringAmong(["showmax-7"])]);
    expect(history.chargesSince).toHaveBeenCalledTimes(1);
    history.revisionValue = 2;
    await hunter.overview();
    expect(history.chargesSince).toHaveBeenCalledTimes(2);
  });

  it("tries again after a failed read", async () => {
    const history = fakeHistory();
    history.chargesSince.mockRejectedValueOnce(new Error("disk"));
    const { hunter } = setup({ history });
    await expect(hunter.overview()).rejects.toThrow("disk");
    expect((await hunter.overview()).activeCount).toBe(2);
  });

  it("marks only detected charges as recurring", async () => {
    const { hunter } = setup();
    expect(await hunter.recurringAmong(["showmax-7", "dstv-9", "nope"])).toEqual(new Set(["showmax-7", "dstv-9"]));
  });

  it("summarises for the Home callout, and finds one subscription with its state", async () => {
    const { hunter } = setup({ states: fakeStates([{ id: "dstv", status: "active", reminder: true }]) });
    expect(await hunter.summarise()).toEqual({
      count: 2,
      monthlyTotal: { cents: 57_800 },
      yearlyTotal: { cents: 693_600 },
      wentUp: 0,
      possibleDuplicates: 0,
      newCount: 0,
    });
    expect((await hunter.find("dstv"))?.subscription).toMatchObject({ name: "DStv", reminder: true, nextCharge: "2027-01-02" });
    expect(await hunter.find("unknown")).toBeNull();
  });

  it("is null for the callout when nothing is active", async () => {
    const { hunter } = setup({ states: fakeStates([{ id: "dstv", status: "ignored", reminder: false }, { id: "showmax", status: "cancelled", reminder: false }]) });
    expect(await hunter.summarise()).toBeNull();
  });

  it("previews an import: rows not saved yet count, fees, transfers and money in do not", async () => {
    const { hunter } = setup({ history: fakeHistory([]) });
    const incoming = [7, 8, 9].map((month) => ({ ...tx(isoDate(2026, month, 1), -15_000, "insurance", "Debit Order: Funeral Cover") }));
    const fee = tx("2026-09-01", -500, "bank-fees", "Debit Order Fee");
    const transfer = tx("2026-09-01", -100_000, "transfers", "Immediate Payment: Sample Friend");
    expect((await hunter.summariseWith([...incoming, fee, transfer]))?.count).toBe(1);
    expect(toCharge(fee, merchants)).toBeNull();
    expect(toCharge(transfer, merchants)).toBeNull();
    expect(toCharge(tx("2026-09-01", 100_000, "income", "Salary"), merchants)).toBeNull();
  });
});

describe("cancel, ignore, restore and reminders", () => {
  it("cancelling saves the status and cancels its reminder", async () => {
    const states = fakeStates([{ id: "dstv", status: "active", reminder: true }]);
    const { hunter } = setup({ states });
    const { scheduler, scheduled } = fakeScheduler("granted");
    const deps = { subscriptions: hunter, states, reminders: scheduler, clock: clockAt(DEC_16) };

    await syncReminders(deps);
    expect(scheduled.at(-1)?.map((item) => item.subscriptionId)).toEqual(["dstv"]);
    await setSubscriptionStatus(deps, "dstv", "cancelled");
    expect(await states.find("dstv")).toEqual({ id: "dstv", status: "cancelled", reminder: true });
    expect(scheduled.at(-1)).toEqual([]);
    await setSubscriptionStatus(deps, "dstv", "active");
    expect(scheduled.at(-1)?.map((item) => item.subscriptionId)).toEqual(["dstv"]);
  });

  it("turning a reminder on with permission schedules 2 days before the next charge", async () => {
    const { hunter, states } = setup();
    const { scheduler, scheduled } = fakeScheduler("granted");
    const deps = { subscriptions: hunter, states, reminders: scheduler, clock: clockAt(DEC_16) };
    expect(await setSubscriptionReminder(deps, "dstv", true)).toBe("on");
    const [reminder] = scheduled.at(-1) ?? [];
    expect(reminder).toMatchObject({ subscriptionId: "dstv", name: "DStv", chargeDate: "2027-01-02", amount: { cents: 47_900 } });
    expect(reminder?.at).toEqual(new Date(2026, 11, 31, 9));
    expect(await setSubscriptionReminder(deps, "dstv", false)).toBe("off");
    expect(scheduled.at(-1)).toEqual([]);
  });

  it("asks for permission only when turning on, and saves nothing when refused", async () => {
    const { hunter, states } = setup();
    const refused = fakeScheduler("prompt", "denied");
    const deps = { subscriptions: hunter, states, reminders: refused.scheduler, clock: clockAt(DEC_16) };
    expect(await setSubscriptionReminder(deps, "dstv", true)).toBe("permission-denied");
    expect(refused.requestPermission).toHaveBeenCalledTimes(1);
    expect(await states.find("dstv")).toBeNull();
    expect(refused.scheduled).toEqual([]);

    const allowed = fakeScheduler("prompt", "granted");
    expect(await setSubscriptionReminder({ ...deps, reminders: allowed.scheduler }, "dstv", true)).toBe("on");
  });

  it("does not prompt again once Android has said no for good", async () => {
    const { hunter, states } = setup();
    const blocked = fakeScheduler("denied");
    const deps = { subscriptions: hunter, states, reminders: blocked.scheduler, clock: clockAt(DEC_16) };
    expect(await setSubscriptionReminder(deps, "dstv", true)).toBe("permission-denied");
    expect(blocked.requestPermission).not.toHaveBeenCalled();
  });

  it("is unsupported in the browser", async () => {
    const { hunter, states } = setup();
    const web = fakeScheduler("unsupported");
    const deps = { subscriptions: hunter, states, reminders: web.scheduler, clock: clockAt(DEC_16) };
    expect(await setSubscriptionReminder(deps, "dstv", true)).toBe("unsupported");
    expect(await states.find("dstv")).toBeNull();
  });

  it("reminders skip lapsed and inactive subscriptions", async () => {
    const { hunter } = setup({ states: fakeStates([{ id: "dstv", status: "active", reminder: true }, { id: "showmax", status: "ignored", reminder: true }]) });
    const { active, needsAttention, inactive } = await hunter.overview();
    expect(remindersFor([...active, ...needsAttention, ...inactive], DEC_16).map((item) => item.subscriptionId)).toEqual(["dstv"]);
  });
});
