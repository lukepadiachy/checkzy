import { describe, expect, it } from "vitest";
import { addDays, isoDate } from "./calendar";
import { money } from "./money";
import { detectRecurring, type Charge, type RecurringSeries } from "./recurring";
import {
  attentionLabel,
  DEFAULT_SUBSCRIPTION_STATE,
  monthlyEquivalent,
  nextReminder,
  priceHistory,
  reminderNotificationId,
  reminderTime,
  subscriptionCharges,
  subscriptionOverview,
  toSubscription,
  yearlyCost,
  type SubscriptionStatus,
} from "./subscriptions";
import { workingDayOnOrAfter } from "./working-days";

// Invented sample data shaped like design 14: nine active charges totalling R2 213.98 a month.

const TODAY = "2026-12-16";
const OPTIONS = { today: TODAY, cycle: { start: "2026-11-25", end: "2026-12-24" } };
let sequence = 0;

function monthly(merchantKey: string, description: string, day: number, cents: readonly number[], categoryId = "subscriptions", shift = false): Charge[] {
  const months = [7, 8, 9, 10, 11, 12].slice(6 - cents.length);
  return months
    .map((month, index) => {
      const nominal = isoDate(2026, month, day);
      sequence += 1;
      return {
        id: `s-${String(sequence).padStart(4, "0")}`,
        date: shift ? workingDayOnOrAfter(nominal) : nominal,
        amount: money(-(cents[index] ?? 0)),
        description,
        categoryId,
        merchantKey,
        accountId: null,
      };
    })
    .filter((row) => row.date <= TODAY);
}

function designHistory(): Charge[] {
  const spotify = monthly("spotify", "Recurring Card Purchase: Spotify", 3, Array(6).fill(6_999));
  const duplicate = { ...spotify[spotify.length - 1], id: "s-dup" } as Charge;
  return [
    ...monthly("virgin active", "Debit Order: Virgin Active", 1, [62_900, 62_900, 62_900, 62_900, 68_900, 68_900], "medical-health", true),
    ...spotify,
    duplicate,
    { id: "s-apple", date: "2026-11-28", amount: money(-5_900), description: "Recurring Card Purchase: AppleCom Bill", categoryId: "subscriptions", merchantKey: "applecom bill", accountId: null },
    ...monthly("showmax", "Recurring Card Purchase: Showmax", 5, Array(6).fill(9_900)),
    ...monthly("netflix", "Recurring Card Purchase: Netflix.Com", 18, Array(5).fill(19_900)),
    ...monthly("dstv", "Debit Order: DStv", 1, Array(6).fill(47_900), "entertainment", true),
    ...monthly("vodacom", "Debit Order: Vodacom", 28, Array(5).fill(39_900), "airtime-data", true),
    ...monthly("funeral cover", "Debit Order: Funeral Cover", 1, Array(6).fill(15_000), "insurance", true),
  ];
}

const NAMES: Record<string, string> = {
  "virgin active": "Virgin Active",
  spotify: "Spotify",
  "applecom bill": "AppleCom Bill",
  showmax: "Showmax",
  netflix: "Netflix",
  dstv: "DStv",
  vodacom: "Vodacom",
  "funeral cover": "Funeral cover",
};

function overview(statuses: Record<string, SubscriptionStatus> = {}) {
  const series = detectRecurring(designHistory(), OPTIONS);
  return subscriptionOverview(
    series.map((item) =>
      toSubscription(item, NAMES[item.id] ?? item.id, { ...DEFAULT_SUBSCRIPTION_STATE, status: statuses[item.id] ?? "active" }, TODAY),
    ),
  );
}

function seriesOf(id: string): RecurringSeries {
  const found = detectRecurring(designHistory(), OPTIONS).find((item) => item.id === id);
  if (found === undefined) throw new Error(`${id} missing`);
  return found;
}

describe("totals (design 14)", () => {
  it("monthly total is the sum of active items: R2 213.98, R26 567.76 a year, 9 active", () => {
    const result = overview();
    expect(result.monthlyTotal.cents).toBe(221_398);
    expect(result.yearlyTotal.cents).toBe(2_656_776);
    expect(result.activeCount).toBe(9);
    const items = [...result.needsAttention, ...result.active];
    expect(items.reduce((total, item) => total + item.monthly.cents, 0)).toBe(result.monthlyTotal.cents);
  });

  it("splits needs attention (in label order) from quiet active ones (by next charge)", () => {
    const result = overview();
    expect(result.needsAttention.map((item) => [item.name, item.label])).toEqual([
      ["Virgin Active", "went-up"],
      ["Spotify", "possible-duplicate"],
      ["AppleCom Bill", "new"],
      ["Showmax", "check-it"],
    ]);
    expect(result.active.map((item) => [item.name, item.nextCharge])).toEqual([
      ["Netflix", "2026-12-18"],
      ["Vodacom", "2026-12-28"],
      ["DStv", "2027-01-01"],
      ["Funeral cover", "2027-01-01"],
    ]);
  });

  it("a possible duplicate counts every charge: Spotify x2 is R139.98", () => {
    const spotify = overview().needsAttention.find((item) => item.id === "spotify");
    expect(spotify?.chargesPerPeriod).toBe(2);
    expect(spotify?.monthly.cents).toBe(13_998);
  });

  it("names the three biggest and their share", () => {
    expect(overview().biggest).toEqual({ names: ["Virgin Active", "DStv", "Vodacom"], sharePercent: 71 });
  });

  it("cancelling drops the monthly total by its amount and moves it to Cancelled or ignored", () => {
    const before = overview();
    const after = overview({ "virgin active": "cancelled" });
    expect(before.monthlyTotal.cents - after.monthlyTotal.cents).toBe(68_900);
    expect(after.activeCount).toBe(8);
    expect(after.inactive.map((item) => [item.name, item.status])).toEqual([["Virgin Active", "cancelled"]]);
  });

  it("ignoring removes it from the list and totals too; restoring brings it back", () => {
    const ignored = overview({ netflix: "ignored" });
    expect(ignored.monthlyTotal.cents).toBe(221_398 - 19_900);
    expect(ignored.active.map((item) => item.id)).not.toContain("netflix");
    expect(ignored.inactive.map((item) => item.id)).toEqual(["netflix"]);
    expect(overview({ netflix: "active" }).monthlyTotal.cents).toBe(221_398);
  });

  it("a lapsed subscription leaves the list unless the user cancelled or ignored it", () => {
    const gym: Charge[] = ["2026-03-02", "2026-04-01"].map((date, index) => ({
      id: `gym-${String(index)}`,
      date,
      amount: money(-34_900),
      description: "Debit Order: Planet Fitness",
      categoryId: "medical-health",
      merchantKey: "planet fitness",
      accountId: null,
    }));
    const lapsed = detectRecurring([...designHistory(), ...gym], OPTIONS).find((item) => item.id === "planet fitness");
    expect(lapsed?.lapsed).toBe(true);
    if (lapsed === undefined) return;
    const asActive = subscriptionOverview([toSubscription(lapsed, "Planet Fitness", DEFAULT_SUBSCRIPTION_STATE, TODAY)]);
    expect(asActive.activeCount).toBe(0);
    expect(asActive.inactive).toEqual([]);
    const asCancelled = subscriptionOverview([toSubscription(lapsed, "Planet Fitness", { status: "cancelled", reminder: false }, TODAY)]);
    expect(asCancelled.inactive.map((item) => item.lastCharged)).toEqual(["2026-04-01"]);
  });
});

describe("normalising other cadences to a month", () => {
  it("weekly x 52 / 12, monthly x 1, yearly / 12, rounded to the cent", () => {
    expect(monthlyEquivalent(8_000, "weekly")).toBe(34_667);
    expect(monthlyEquivalent(19_900, "monthly")).toBe(19_900);
    expect(monthlyEquivalent(49_900, "yearly")).toBe(4_158);
  });

  it("yearly cost is exact per cadence", () => {
    expect(yearlyCost(8_000, "weekly")).toBe(416_000);
    expect(yearlyCost(19_900, "monthly")).toBe(238_800);
    expect(yearlyCost(49_900, "yearly")).toBe(49_900);
  });
});

describe("labels", () => {
  it("one label per row, in priority: went up, duplicate, new, check it", () => {
    const base = seriesOf("netflix");
    const flags = { wentUp: null, possibleDuplicate: false, isNew: false, checkIt: false };
    const rise = { fromCents: 1, toCents: 2, on: TODAY };
    expect(attentionLabel({ ...base, flags })).toBeNull();
    expect(attentionLabel({ ...base, flags: { ...flags, checkIt: true, isNew: true } })).toBe("new");
    expect(attentionLabel({ ...base, flags: { ...flags, checkIt: true, possibleDuplicate: true } })).toBe("possible-duplicate");
    expect(attentionLabel({ ...base, flags: { ...flags, wentUp: rise, possibleDuplicate: true } })).toBe("went-up");
  });
});

describe("detail data (design 15)", () => {
  it("price history: the last 6 months, Jul to Dec", () => {
    expect(priceHistory(seriesOf("virgin active"))).toEqual([
      { period: "2026-07-01", amountCents: 62_900 },
      { period: "2026-08-01", amountCents: 62_900 },
      { period: "2026-09-01", amountCents: 62_900 },
      { period: "2026-10-01", amountCents: 62_900 },
      { period: "2026-11-01", amountCents: 68_900 },
      { period: "2026-12-01", amountCents: 68_900 },
    ]);
  });

  it("price history shows a skipped month as empty and starts at the first charge", () => {
    expect(priceHistory(seriesOf("netflix")).map((point) => point.period)).toEqual(["2026-08-18", "2026-09-18", "2026-10-18", "2026-11-18"]);
    const netflix = seriesOf("netflix");
    const withGap = { ...netflix, occurrences: netflix.occurrences.filter((item) => item.period !== -2) };
    expect(priceHistory(withGap)[1]).toEqual({ period: "2026-09-18", amountCents: null });
  });

  it("every charge, newest first, with the date and amount (both Spotify charges)", () => {
    const charges = subscriptionCharges(seriesOf("spotify"));
    expect(charges.slice(0, 3).map((item) => [item.date, item.amount.cents])).toEqual([
      ["2026-12-03", -6_999],
      ["2026-12-03", -6_999],
      ["2026-11-03", -6_999],
    ]);
    expect(charges).toHaveLength(7);
  });
});

describe("reminders", () => {
  it("goes off 2 days before at 09:00 phone time: a charge on 1 Jan reminds on 30 Dec", () => {
    const at = reminderTime("2027-01-01");
    expect([at.getFullYear(), at.getMonth() + 1, at.getDate(), at.getHours(), at.getMinutes()]).toEqual([2026, 12, 30, 9, 0]);
  });

  it("uses the next charge whose reminder is still ahead", () => {
    const virgin = seriesOf("virgin active");
    expect(nextReminder(virgin, new Date(2026, 11, 16, 10), TODAY).chargeDate).toBe("2027-01-01");
    // 30 Dec after 09:00: the 1 Jan reminder has passed, so the 1 Feb one is next.
    expect(nextReminder(virgin, new Date(2026, 11, 30, 9, 30), "2026-12-30").chargeDate).toBe("2027-02-01");
  });

  it("notification ids are stable, positive and differ per subscription", () => {
    expect(reminderNotificationId("virgin active")).toBe(reminderNotificationId("virgin active"));
    expect(reminderNotificationId("virgin active")).not.toBe(reminderNotificationId("spotify"));
    for (const id of Object.keys(NAMES)) {
      expect(reminderNotificationId(id)).toBeGreaterThan(0);
      expect(reminderNotificationId(id)).toBeLessThanOrEqual(0x7fffffff);
    }
  });

  it("next charge is recomputed from today", () => {
    expect(toSubscription(seriesOf("netflix"), "Netflix", DEFAULT_SUBSCRIPTION_STATE, addDays(TODAY, 3)).nextCharge).toBe("2027-01-18");
  });
});
