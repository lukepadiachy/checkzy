import type { AccountId } from "./account";
import { addDays, parseIsoDate } from "./calendar";
import { money, type Money } from "./money";
import { expectedDate, nextChargeOnOrAfter, type Cadence, type RecurringSeries } from "./recurring";
import type { IsoDate } from "./transaction";

/** What the user decided about a subscription; "active" until they say otherwise. */
export const SUBSCRIPTION_STATUSES = ["active", "cancelled", "ignored"] as const;
export type SubscriptionStatus = (typeof SUBSCRIPTION_STATUSES)[number];

export function isSubscriptionStatus(value: unknown): value is SubscriptionStatus {
  return SUBSCRIPTION_STATUSES.some((status) => status === value);
}

/** The user's saved choices for one subscription (keyed by the series id). */
export interface SubscriptionState {
  readonly id: string;
  readonly status: SubscriptionStatus;
  /** "Remind me 2 days before the next charge". */
  readonly reminder: boolean;
}

export const DEFAULT_SUBSCRIPTION_STATE: Omit<SubscriptionState, "id"> = { status: "active", reminder: false };

/** The one label a row in "Needs attention" shows, in this priority order. */
export const ATTENTION_LABELS = ["went-up", "possible-duplicate", "new", "check-it"] as const;
export type AttentionLabel = (typeof ATTENTION_LABELS)[number];

export interface Subscription {
  readonly id: string;
  /** Display name, e.g. "Virgin Active". */
  readonly name: string;
  readonly series: RecurringSeries;
  readonly status: SubscriptionStatus;
  readonly reminder: boolean;
  readonly label: AttentionLabel | null;
  /** The user's other accounts that also pay this merchant right now (a possible duplicate). */
  readonly alsoPaidFrom: readonly AccountId[];
  /** One charge at the latest price. */
  readonly chargeAmount: Money;
  /** Charges per period at the latest occurrence (2 for a possible duplicate). */
  readonly chargesPerPeriod: number;
  /** Monthly-equivalent cost of every charge per period, positive cents. */
  readonly monthly: Money;
  readonly yearly: Money;
  readonly lastCharged: IsoDate;
  /** Next expected charge, today or later. */
  readonly nextCharge: IsoDate;
}

export interface SubscriptionOverview {
  /** Sum of active subscriptions' monthly cost. */
  readonly monthlyTotal: Money;
  readonly yearlyTotal: Money;
  /** Active charges (a possible duplicate counts twice). */
  readonly activeCount: number;
  /** The biggest few by monthly cost and their share of the total ("make up 62% of it"). */
  readonly biggest: { readonly names: readonly string[]; readonly sharePercent: number } | null;
  readonly needsAttention: readonly Subscription[];
  readonly active: readonly Subscription[];
  /** Cancelled or ignored by the user. */
  readonly inactive: readonly Subscription[];
}

export const BIGGEST_COUNT = 3;
const MONTHS_PER_YEAR = 12;
const WEEKS_PER_YEAR = 52;
const PERCENT = 100;

/** Charges per year for each cadence; monthly-equivalent is yearly / 12. */
export const CHARGES_PER_YEAR: Readonly<Record<Cadence, number>> = {
  weekly: WEEKS_PER_YEAR,
  monthly: MONTHS_PER_YEAR,
  yearly: 1,
};

/** Monthly-equivalent cost of `cents` charged once per period: weekly x 52 / 12, monthly x 1, yearly / 12 (rounded to the cent). */
export function monthlyEquivalent(cents: number, cadence: Cadence): number {
  return Math.round((cents * CHARGES_PER_YEAR[cadence]) / MONTHS_PER_YEAR);
}

export function yearlyCost(cents: number, cadence: Cadence): number {
  return cents * CHARGES_PER_YEAR[cadence];
}

/** The row's label, highest priority first; null for a quiet subscription. */
export function attentionLabel(series: RecurringSeries, alsoPaidFrom: readonly AccountId[] = []): AttentionLabel | null {
  const { flags } = series;
  if (flags.wentUp !== null) return "went-up";
  if (flags.possibleDuplicate || alsoPaidFrom.length > 0) return "possible-duplicate";
  if (flags.isNew) return "new";
  if (flags.checkIt) return "check-it";
  return null;
}

export function toSubscription(
  series: RecurringSeries,
  name: string,
  state: Omit<SubscriptionState, "id">,
  today: IsoDate,
): Subscription {
  const latest = series.occurrences[series.occurrences.length - 1];
  if (latest === undefined) throw new Error("A recurring series always has at least one occurrence");
  const perPeriod = latest.amountCents * latest.chargeIds.length;
  return {
    id: series.id,
    name,
    series,
    status: state.status,
    reminder: state.reminder,
    label: attentionLabel(series),
    alsoPaidFrom: [],
    chargeAmount: money(latest.amountCents),
    chargesPerPeriod: latest.chargeIds.length,
    monthly: money(monthlyEquivalent(perPeriod, series.cadence)),
    yearly: money(yearlyCost(perPeriod, series.cadence)),
    lastCharged: latest.date,
    nextCharge: nextChargeOnOrAfter(series, today),
  };
}

function isLive(item: Subscription): boolean {
  return item.status === "active" && !item.series.lapsed;
}

/** Marks merchants two or more accounts are paying; one the user cancelled, or that stopped, no longer counts. */
export function flagPaidFromTwoAccounts(subscriptions: readonly Subscription[]): Subscription[] {
  return subscriptions.map((item) => {
    if (!isLive(item)) return item;
    const alsoPaidFrom = subscriptions
      .filter((other) => isLive(other) && other.series.merchantKey === item.series.merchantKey && other.id !== item.id)
      .flatMap((other) => other.series.accountId ?? []);
    return alsoPaidFrom.length === 0 ? item : { ...item, alsoPaidFrom, label: attentionLabel(item.series, alsoPaidFrom) };
  });
}

function byLabelThenName(a: Subscription, b: Subscription): number {
  const rank = (item: Subscription) => (item.label === null ? ATTENTION_LABELS.length : ATTENTION_LABELS.indexOf(item.label));
  return rank(a) - rank(b) || a.name.localeCompare(b.name);
}

function byNextChargeThenName(a: Subscription, b: Subscription): number {
  return a.nextCharge.localeCompare(b.nextCharge) || a.name.localeCompare(b.name);
}

function sumCents(items: readonly Subscription[], pick: (item: Subscription) => Money): number {
  return items.reduce((total, item) => total + pick(item).cents, 0);
}

function biggestShare(active: readonly Subscription[], totalCents: number): SubscriptionOverview["biggest"] {
  // One line per merchant, so one paid from two accounts is named once.
  const merchants = new Map<string, { readonly name: string; readonly cents: number }>();
  for (const { series, name, monthly } of active) {
    merchants.set(series.merchantKey, { name, cents: (merchants.get(series.merchantKey)?.cents ?? 0) + monthly.cents });
  }
  if (merchants.size <= BIGGEST_COUNT || totalCents === 0) return null;
  const top = [...merchants.values()].sort((a, b) => b.cents - a.cents || a.name.localeCompare(b.name)).slice(0, BIGGEST_COUNT);
  return {
    names: top.map((item) => item.name),
    sharePercent: Math.round((top.reduce((total, item) => total + item.cents, 0) * PERCENT) / totalCents),
  };
}

/** Builds the Subscriptions screen: lapsed series drop out unless the user cancelled or ignored them. */
export function subscriptionOverview(subscriptions: readonly Subscription[]): SubscriptionOverview {
  const live = subscriptions.filter(isLive);
  const inactive = subscriptions.filter((item) => item.status !== "active").sort((a, b) => a.name.localeCompare(b.name));
  const monthlyTotal = sumCents(live, (item) => item.monthly);
  return {
    monthlyTotal: money(monthlyTotal),
    yearlyTotal: money(sumCents(live, (item) => item.yearly)),
    activeCount: live.reduce((total, item) => total + item.chargesPerPeriod, 0),
    biggest: biggestShare(live, monthlyTotal),
    needsAttention: live.filter((item) => item.label !== null).sort(byLabelThenName),
    active: live.filter((item) => item.label === null).sort(byNextChargeThenName),
    inactive,
  };
}

/** One bar on "Price history": a period's start and what was charged in it (null: nothing that period). */
export interface PricePoint {
  readonly period: IsoDate;
  readonly amountCents: number | null;
}

export const PRICE_HISTORY_PERIODS = 6;

/** The last few periods up to the latest charge, every charge in a period added up (two Spotify charges are R139.98). */
export function priceHistory(series: RecurringSeries, periods = PRICE_HISTORY_PERIODS): PricePoint[] {
  const first = series.occurrences[0]?.period ?? 0;
  const from = Math.max(first, 1 - periods);
  const points: PricePoint[] = [];
  for (let period = from; period <= 0; period += 1) {
    const occurrence = series.occurrences.find((item) => item.period === period);
    points.push({
      period: expectedDate(series.cadence, series.latestSlot, series.evidence.anchorDay, period),
      amountCents: occurrence === undefined ? null : occurrence.amountCents * occurrence.chargeIds.length,
    });
  }
  return points;
}

/** Every charge in the series, newest first (15 Subscription detail, "Charges"). */
export interface SubscriptionCharge {
  readonly id: string;
  readonly date: IsoDate;
  /** Negative, as on the statement. */
  readonly amount: Money;
}

export function subscriptionCharges(series: RecurringSeries): SubscriptionCharge[] {
  return series.occurrences
    .flatMap((occurrence) =>
      occurrence.chargeIds.map((id) => ({ id, date: occurrence.date, amount: money(-occurrence.amountCents) })),
    )
    .sort((a, b) => b.date.localeCompare(a.date) || a.id.localeCompare(b.id));
}

/** Days before the expected charge that the reminder goes off. */
export const REMINDER_DAYS_BEFORE = 2;
/** Local time of day for reminders: after people wake, before the debit order run is long done. */
export const REMINDER_HOUR = 9;

/** When to remind about a charge expected on `chargeDate`: 2 days before at 09:00 phone time (1 Jan is 30 Dec). */
export function reminderTime(chargeDate: IsoDate): Date {
  const { year, month, day } = parseIsoDate(addDays(chargeDate, -REMINDER_DAYS_BEFORE));
  return new Date(year, month - 1, day, REMINDER_HOUR);
}

/** The first upcoming charge whose reminder time is still ahead of `now` (a reminder that has passed is not sent late). */
export function nextReminder(series: RecurringSeries, now: Date, today: IsoDate): { chargeDate: IsoDate; at: Date } {
  let chargeDate = nextChargeOnOrAfter(series, today);
  while (reminderTime(chargeDate).getTime() <= now.getTime()) {
    chargeDate = nextChargeOnOrAfter(series, addDays(chargeDate, 1));
  }
  return { chargeDate, at: reminderTime(chargeDate) };
}

const FNV_OFFSET = 0x811c9dc5;
const FNV_PRIME = 0x01000193;
const INT31 = 0x7fffffff;

/** A stable positive 31-bit id for a subscription's reminder (Android notification ids are ints). */
export function reminderNotificationId(subscriptionId: string): number {
  let hash = FNV_OFFSET;
  for (const char of subscriptionId) {
    hash ^= char.codePointAt(0) ?? 0;
    hash = Math.imul(hash, FNV_PRIME) >>> 0;
  }
  return (hash & INT31) || 1;
}
