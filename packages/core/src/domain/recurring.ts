import { addDays, daysBetween, daysInMonth, isoDate, parseIsoDate, shiftMonth, weekday } from "./calendar";
import type { Money } from "./money";
import type { PaydayCycle } from "./payday";
import type { CategoryId, IsoDate } from "./transaction";
import { workingDayOnOrAfter, workingDayOnOrBefore } from "./working-days";

// DetectRecurring: deterministic subscription and debit order detection; the rules are in docs/architecture.md (CHE-9).

/** One money-out row as detection sees it. */
export interface Charge {
  readonly id: string;
  readonly date: IsoDate;
  readonly description: string;
  /** Negative: money out. */
  readonly amount: Money;
  readonly categoryId: CategoryId | null;
  /** CHE-8's merchant key ("virgin active"). */
  readonly merchantKey: string;
}

export const CADENCES = ["weekly", "monthly", "yearly"] as const;
export type Cadence = (typeof CADENCES)[number];

/** How the statement labels the row: Capitec prints "Debit Order: ..." and "Recurring Card Purchase: ...". */
export type RecurringMarker = "debit-order" | "recurring-card";

export interface RecurringOccurrence {
  readonly date: IsoDate;
  /** One charge's amount, as positive cents. */
  readonly amountCents: number;
  /** Usually one; more when the same amount was charged more than once that day. */
  readonly chargeIds: readonly string[];
  /** Periods before the latest occurrence: 0 is the latest, -1 the period before, and so on. */
  readonly period: number;
}

export interface PriceChange {
  readonly fromCents: number;
  readonly toCents: number;
  /** The first charge at the new price. */
  readonly on: IsoDate;
}

/** Why detection thinks it is recurring; the detail screen turns this into sentences. */
export interface RecurringEvidence {
  readonly cadence: Cadence;
  readonly occurrences: number;
  /** Periods from the first charge to the latest, both counted (6 for Jul to Dec). */
  readonly periods: number;
  readonly skippedPeriods: number;
  /** Monthly: the day of the month (1-31). Weekly: 0-6, Sunday first. Yearly: the day of the month. */
  readonly anchorDay: number;
  /** Largest distance in days between a charge and its expected date. */
  readonly maxDriftDays: number;
  /** Every charge that was off its date was moved to the working day before or after it. */
  readonly onlyWorkingDayShifts: boolean;
  readonly marker: RecurringMarker | null;
  readonly priceChanges: readonly PriceChange[];
}

export interface RecurringFlags {
  /** The latest price change, when it was an increase at one of the last two charges. */
  readonly wentUp: PriceChange | null;
  /** The latest occurrence was charged more than once on the same day. */
  readonly possibleDuplicate: boolean;
  /** First-ever charge from this merchant falls in the current payday cycle. */
  readonly isNew: boolean;
  /** A card subscription in a discretionary category, charged every month for CHECK_IT_MONTHS or more. */
  readonly checkIt: boolean;
}

export interface RecurringSeries {
  /** Stable across imports: the merchant key (one series per merchant). */
  readonly id: string;
  readonly latestDescription: string;
  readonly categoryId: CategoryId | null;
  readonly cadence: Cadence;
  /** Oldest first. */
  readonly occurrences: readonly RecurringOccurrence[];
  readonly evidence: RecurringEvidence;
  /** The expected date of the latest occurrence's period (the latest charge before any shift). */
  readonly latestSlot: IsoDate;
  /** The next expected charge after the latest one, before any weekend shift. */
  readonly nextExpected: IsoDate;
  /** Two expected charges (one, for yearly) have passed in the history without it. */
  readonly lapsed: boolean;
  readonly flags: RecurringFlags;
}

export interface DetectOptions {
  readonly today: IsoDate;
  /** The payday cycle `today` is in ("New this month" means first charged in it). */
  readonly cycle: PaydayCycle;
}

export const DAY_TOLERANCE: Readonly<Record<Cadence, number>> = { weekly: 1, monthly: 3, yearly: 7 };
export const MIN_OCCURRENCES: Readonly<Record<Cadence, number>> = { weekly: 4, monthly: 3, yearly: 2 };
/** A marked debit order or recurring card payment counts from its first charge. */
export const MIN_MARKED_OCCURRENCES = 1;
/** Missed periods allowed inside a series (a skipped month). */
export const MAX_SKIPPED_IN_A_ROW = 1;
/** Further from the next charge than this (as a share of the larger) and it is something else. */
export const PRICE_CHANGE_LIMIT = 0.5;
/** Within this share (or STABLE_MIN_CENTS) the price did not change: usage-based bills wobble. */
export const STABLE_SHARE = 0.02;
export const STABLE_MIN_CENTS = 100;
export const MIN_SHARE = 0.5;
export const MAX_UNMARKED_PRICE_CHANGES = 2;
export const CHECK_IT_MONTHS = 6;
/** Spending people forget about; essentials (rent, insurance, phone, gym fees as health) are left alone. */
export const DISCRETIONARY_CATEGORIES: ReadonlySet<CategoryId> = new Set(["subscriptions", "entertainment"]);
/** A charge is "recent" for "went up" when it is one of the last this-many. */
const WENT_UP_WITHIN = 2;
/** Days past an expected date before it counts as missed. */
const GRACE_DAYS: Readonly<Record<Cadence, number>> = { weekly: 2, monthly: 7, yearly: 30 };
/** Expected charges that may be missing at the end before the series is lapsed. */
const MISSES_BEFORE_LAPSED: Readonly<Record<Cadence, number>> = { weekly: 1, monthly: 1, yearly: 0 };

const DEBIT_ORDER_PREFIXES = ["debit order", "dbt order", "do:"];
const RECURRING_CARD_PREFIXES = ["recurring card purchase", "recurring card"];

/** The statement's own "this repeats" label on a row, if any. */
export function recurringMarker(description: string): RecurringMarker | null {
  const text = description.trim().toLocaleLowerCase("en-ZA");
  if (DEBIT_ORDER_PREFIXES.some((prefix) => text.startsWith(prefix))) return "debit-order";
  if (RECURRING_CARD_PREFIXES.some((prefix) => text.startsWith(prefix))) return "recurring-card";
  return null;
}

/** The expected date `periods` periods after (or before, when negative) `base`, keeping `anchorDay`. */
export function expectedDate(cadence: Cadence, base: IsoDate, anchorDay: number, periods: number): IsoDate {
  switch (cadence) {
    case "weekly":
      return addDays(base, 7 * periods);
    case "monthly": {
      const { year, month } = parseIsoDate(base);
      const shifted = shiftMonth(year, month, periods);
      return isoDate(shifted.year, shifted.month, Math.min(anchorDay, daysInMonth(shifted.year, shifted.month)));
    }
    case "yearly": {
      const { year, month } = parseIsoDate(base);
      return isoDate(year + periods, month, Math.min(anchorDay, daysInMonth(year + periods, month)));
    }
    default: {
      const unhandled: never = cadence;
      throw new Error(`Unhandled cadence: ${String(unhandled)}`);
    }
  }
}

/** The first expected charge on or after `from` (the "next charge" shown, never in the past). */
export function nextChargeOnOrAfter(series: RecurringSeries, from: IsoDate): IsoDate {
  let periods = 1;
  let date = series.nextExpected;
  while (date < from) {
    periods += 1;
    date = expectedDate(series.cadence, series.latestSlot, series.evidence.anchorDay, periods);
  }
  return date;
}

/** Reads an index the caller knows exists. */
function present<T>(value: T | undefined): T {
  if (value === undefined) throw new Error("Expected a value at this index");
  return value;
}

/** Same amount, same day, same merchant: one occurrence charged several times. */
interface Occurrence {
  readonly date: IsoDate;
  readonly amountCents: number;
  readonly charges: readonly Charge[];
}

interface Match {
  readonly occurrence: Occurrence;
  readonly period: number;
  readonly drift: number;
  readonly workingDayShift: boolean;
}

interface Chain {
  readonly cadence: Cadence;
  readonly anchorDay: number;
  readonly base: IsoDate;
  /** Oldest first. */
  readonly matches: readonly Match[];
  readonly skipped: number;
}

function toOccurrences(charges: readonly Charge[]): Occurrence[] {
  const byDayAndAmount = new Map<string, Charge[]>();
  for (const charge of charges) {
    const key = `${charge.date}|${String(charge.amount.cents)}`;
    const group = byDayAndAmount.get(key);
    if (group === undefined) byDayAndAmount.set(key, [charge]);
    else group.push(charge);
  }
  return [...byDayAndAmount.values()]
    .map((group) => {
      const sorted = [...group].sort((a, b) => a.id.localeCompare(b.id));
      const first = present(sorted[0]);
      return { date: first.date, amountCents: -first.amount.cents, charges: sorted };
    })
    .sort((a, b) => a.date.localeCompare(b.date) || a.amountCents - b.amountCents);
}

function sameThing(a: number, b: number): boolean {
  return Math.abs(a - b) <= PRICE_CHANGE_LIMIT * Math.max(a, b);
}

function samePrice(a: number, b: number): boolean {
  return Math.abs(a - b) <= Math.max(STABLE_MIN_CENTS, Math.round(STABLE_SHARE * Math.max(a, b)));
}

/** How a charge on `date` fits the expected date, or null when it is too far off. */
function fit(date: IsoDate, expected: IsoDate, cadence: Cadence): { drift: number; workingDayShift: boolean } | null {
  const drift = Math.abs(daysBetween(expected, date));
  const workingDayShift = drift > 0 && (date === workingDayOnOrAfter(expected) || date === workingDayOnOrBefore(expected));
  if (drift <= DAY_TOLERANCE[cadence] || workingDayShift) return { drift, workingDayShift };
  return null;
}

/** The index of the first occurrence dated on or after `date` (occurrences are sorted by date). */
function firstOnOrAfter(occurrences: readonly Occurrence[], date: IsoDate): number {
  let low = 0;
  let high = occurrences.length;
  while (low < high) {
    const middle = (low + high) >> 1;
    if (present(occurrences[middle]).date < date) low = middle + 1;
    else high = middle;
  }
  return low;
}

/** Widest window a working-day shift can need (Easter: Thursday to Tuesday). */
const SEARCH_MARGIN_DAYS = 6;

function bestMatch(
  occurrences: readonly Occurrence[],
  expected: IsoDate,
  cadence: Cadence,
  before: IsoDate,
  nextAmount: number,
  used: ReadonlySet<Occurrence>,
): Omit<Match, "period"> | null {
  const margin = DAY_TOLERANCE[cadence] + SEARCH_MARGIN_DAYS;
  let best: Omit<Match, "period"> | null = null;
  for (let index = firstOnOrAfter(occurrences, addDays(expected, -margin)); index < occurrences.length; index += 1) {
    const occurrence = present(occurrences[index]);
    if (occurrence.date > addDays(expected, margin) || occurrence.date >= before) break;
    if (used.has(occurrence) || !sameThing(occurrence.amountCents, nextAmount)) continue;
    const fitted = fit(occurrence.date, expected, cadence);
    if (fitted === null) continue;
    const gap = Math.abs(occurrence.amountCents - nextAmount);
    const bestGap = best === null ? Infinity : Math.abs(best.occurrence.amountCents - nextAmount);
    if (best === null || gap < bestGap || (gap === bestGap && fitted.drift < best.drift)) {
      best = { occurrence, ...fitted };
    }
  }
  return best;
}

/** The expected date nearest to `date` for this anchor (its own month, or the one either side). */
function nearestSlot(cadence: Cadence, date: IsoDate, anchorDay: number): IsoDate {
  if (cadence === "weekly") return date;
  const candidates = [-1, 0, 1].map((periods) => expectedDate(cadence, date, anchorDay, periods));
  return candidates.reduce((best, candidate) =>
    Math.abs(daysBetween(candidate, date)) < Math.abs(daysBetween(best, date)) ? candidate : best,
  );
}

function walkBack(occurrences: readonly Occurrence[], start: Occurrence, cadence: Cadence, anchorDay: number): Chain {
  const base = nearestSlot(cadence, start.date, anchorDay);
  const startFit = fit(start.date, base, cadence) ?? { drift: 0, workingDayShift: false };
  const matches: Match[] = [{ occurrence: start, period: 0, ...startFit }];
  const used = new Set<Occurrence>([start]);
  const earliest = present(occurrences[0]);
  let missedInARow = 0;
  let skipped = 0;
  for (let period = -1; ; period -= 1) {
    const expected = expectedDate(cadence, base, anchorDay, period);
    if (daysBetween(earliest.date, expected) < -(DAY_TOLERANCE[cadence] + SEARCH_MARGIN_DAYS)) break;
    const oldest = present(matches[0]);
    const found = bestMatch(occurrences, expected, cadence, oldest.occurrence.date, oldest.occurrence.amountCents, used);
    if (found === null) {
      missedInARow += 1;
      if (missedInARow > MAX_SKIPPED_IN_A_ROW) break;
      continue;
    }
    skipped += missedInARow;
    missedInARow = 0;
    used.add(found.occurrence);
    matches.unshift({ ...found, period });
  }
  return { cadence, anchorDay, base, matches, skipped };
}

function median(values: readonly number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.floor((sorted.length - 1) / 2)] ?? 0;
}

/** Walks once from the charge's own day, then again from the series' typical day, so one shifted charge cannot set the anchor. */
function chainFrom(occurrences: readonly Occurrence[], start: Occurrence, cadence: Cadence): Chain {
  const startDay = parseIsoDate(start.date).day;
  const first = walkBack(occurrences, start, cadence, startDay);
  if (cadence === "weekly") return first;
  const typicalDay = median(first.matches.map((match) => parseIsoDate(match.occurrence.date).day));
  return typicalDay === startDay ? first : walkBack(occurrences, start, cadence, typicalDay);
}

function chargeCount(matches: readonly Match[]): number {
  return matches.reduce((total, match) => total + match.occurrence.charges.length, 0);
}

function priceChanges(matches: readonly Match[]): PriceChange[] {
  const changes: PriceChange[] = [];
  for (let index = 1; index < matches.length; index += 1) {
    const previous = present(matches[index - 1]).occurrence;
    const current = present(matches[index]).occurrence;
    if (!samePrice(previous.amountCents, current.amountCents)) {
      changes.push({ fromCents: previous.amountCents, toCents: current.amountCents, on: current.date });
    }
  }
  return changes;
}

function markerOf(matches: readonly Match[]): RecurringMarker | null {
  for (const match of [...matches].reverse()) {
    for (const charge of match.occurrence.charges) {
      const marker = recurringMarker(charge.description);
      if (marker !== null) return marker;
    }
  }
  return null;
}

/** Rule 4 and 5: enough occurrences, and an unmarked series must dominate its merchant's charges. */
function holds(chain: Chain, occurrences: readonly Occurrence[], marker: RecurringMarker | null): boolean {
  const { matches, cadence } = chain;
  const minimum = marker !== null && cadence === "monthly" ? MIN_MARKED_OCCURRENCES : MIN_OCCURRENCES[cadence];
  if (matches.length < minimum) return false;
  if (marker !== null) return true;
  if (priceChanges(matches).length > MAX_UNMARKED_PRICE_CHANGES) return false;
  const from = present(matches[0]).occurrence.date;
  const to = present(matches[matches.length - 1]).occurrence.date;
  const inSpan = occurrences.filter((occurrence) => occurrence.date >= from && occurrence.date <= to);
  const allCharges = inSpan.reduce((total, occurrence) => total + occurrence.charges.length, 0);
  return chargeCount(matches) >= MIN_SHARE * allCharges;
}

function findChain(occurrences: readonly Occurrence[]): { chain: Chain; marker: RecurringMarker | null } | null {
  for (let index = occurrences.length - 1; index >= 0; index -= 1) {
    const start = present(occurrences[index]);
    for (const cadence of CADENCES) {
      const chain = chainFrom(occurrences, start, cadence);
      const marker = markerOf(chain.matches);
      // A lone marked charge is a monthly candidate only; weekly and yearly need real repeats.
      if (cadence !== "monthly" && chain.matches.length < MIN_OCCURRENCES[cadence]) continue;
      if (holds(chain, occurrences, marker)) return { chain, marker };
    }
  }
  return null;
}

interface HistoryFacts {
  readonly asOf: IsoDate;
  readonly historyStart: IsoDate;
}

function toSeries(
  merchantKey: string,
  merchantFirstCharge: IsoDate,
  { chain, marker }: { chain: Chain; marker: RecurringMarker | null },
  facts: HistoryFacts,
  options: DetectOptions,
): RecurringSeries {
  const { cadence, anchorDay, base, matches, skipped } = chain;
  const latest = present(matches[matches.length - 1]).occurrence;
  const first = present(matches[0]).occurrence;
  const changes = priceChanges(matches);
  const occurrences: RecurringOccurrence[] = matches.map((match) => ({
    date: match.occurrence.date,
    amountCents: match.occurrence.amountCents,
    chargeIds: match.occurrence.charges.map((charge) => charge.id),
    period: match.period,
  }));
  const latestChange = changes[changes.length - 1];
  const recentFrom = occurrences[Math.max(0, occurrences.length - WENT_UP_WITHIN)]?.date ?? latest.date;
  const wentUp =
    latestChange !== undefined && latestChange.toCents > latestChange.fromCents && latestChange.on >= recentFrom
      ? latestChange
      : null;
  const categoryId = latest.charges[latest.charges.length - 1]?.categoryId ?? null;
  const missedUntil = expectedDate(cadence, base, anchorDay, 1 + MISSES_BEFORE_LAPSED[cadence]);
  const evidence: RecurringEvidence = {
    cadence,
    occurrences: matches.length,
    periods: 1 - present(matches[0]).period,
    skippedPeriods: skipped,
    anchorDay: cadence === "weekly" ? weekday(base) : anchorDay,
    maxDriftDays: Math.max(...matches.map((match) => match.drift)),
    onlyWorkingDayShifts: matches.every((match) => match.drift === 0 || match.workingDayShift),
    marker,
    priceChanges: changes,
  };
  return {
    id: merchantKey,
    latestDescription: latest.charges[latest.charges.length - 1]?.description ?? "",
    categoryId,
    cadence,
    occurrences,
    evidence,
    latestSlot: base,
    nextExpected: expectedDate(cadence, base, anchorDay, 1),
    lapsed: daysBetween(missedUntil, facts.asOf) > GRACE_DAYS[cadence],
    flags: {
      wentUp,
      possibleDuplicate: latest.charges.length > 1,
      isNew:
        first.date >= options.cycle.start &&
        first.date <= options.cycle.end &&
        merchantFirstCharge === first.date &&
        facts.historyStart < options.cycle.start,
      checkIt:
        cadence === "monthly" &&
        marker !== "debit-order" &&
        categoryId !== null &&
        DISCRETIONARY_CATEGORIES.has(categoryId) &&
        matches.length >= CHECK_IT_MONTHS &&
        skipped === 0,
    },
  };
}

/** DetectRecurring over a money-out history (any order). At most one series per merchant, sorted by merchant key. */
export function detectRecurring(charges: readonly Charge[], options: DetectOptions): RecurringSeries[] {
  const outgoing = charges.filter((charge) => charge.amount.cents < 0 && charge.merchantKey !== "");
  if (outgoing.length === 0) return [];
  const dates = outgoing.map((charge) => charge.date).sort();
  const facts: HistoryFacts = { historyStart: present(dates[0]), asOf: present(dates[dates.length - 1]) };

  const byMerchant = new Map<string, Charge[]>();
  for (const charge of outgoing) {
    const group = byMerchant.get(charge.merchantKey);
    if (group === undefined) byMerchant.set(charge.merchantKey, [charge]);
    else group.push(charge);
  }

  const series: RecurringSeries[] = [];
  for (const [merchantKey, group] of [...byMerchant.entries()].sort(([a], [b]) => a.localeCompare(b))) {
    const occurrences = toOccurrences(group);
    const found = findChain(occurrences);
    if (found !== null) series.push(toSeries(merchantKey, present(occurrences[0]).date, found, facts, options));
  }
  return series;
}
