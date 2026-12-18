import type { AttentionLabel, Cadence, IsoDate, PricePoint, RecurringEvidence, Subscription } from "@checkzy/core";
import { formatDayMonth, formatRand, formatWholeRand } from "@checkzy/ui";

const MONTH_NAMES = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const CENTS_PER_RAND = 100;

/** "November" for "2026-11-02". */
export function monthName(date: IsoDate): string {
  return MONTH_NAMES[Number(date.slice(5, 7)) - 1] ?? date;
}

/** "Nov" for "2026-11-02". */
export function shortMonth(date: IsoDate): string {
  return monthName(date).slice(0, 3);
}

/** "1st", "2nd", "3rd", "11th", "22nd". */
export function ordinal(day: number): string {
  const teen = day % 100 >= 11 && day % 100 <= 13;
  const suffix = teen ? "th" : (["th", "st", "nd", "rd"][day % 10] ?? "th");
  return `${String(day)}${suffix}`;
}

/** "R60" for whole rands, "R60.50" otherwise (the "Went up" chip). */
export function shortRand(cents: number): string {
  return cents % CENTS_PER_RAND === 0 ? formatWholeRand(cents) : formatRand(cents);
}

/** "Spotify ×2" for a possible duplicate, otherwise the name. */
export function displayName(item: Subscription): string {
  return item.chargesPerPeriod > 1 ? `${item.name} ×${String(item.chargesPerPeriod)}` : item.name;
}

/** What one period costs: every charge in it (R139.98 for Spotify ×2). */
export function periodCents(item: Subscription): number {
  return item.chargeAmount.cents * item.chargesPerPeriod;
}

const CADENCE_WORD: Record<Cadence, string> = { weekly: "Weekly", monthly: "Monthly", yearly: "Yearly" };

/** "Debit order" when the statement says so, otherwise how often: "Monthly". */
export function kindLabel(item: Subscription): string {
  return item.series.evidence.marker === "debit-order" ? "Debit order" : CADENCE_WORD[item.series.cadence];
}

/** "/month", "/week", "/year" after the detail screen's price. */
export function perPeriod(cadence: Cadence): string {
  return { weekly: "/week", monthly: "/month", yearly: "/year" }[cadence];
}

/** The chip on a "Needs attention" row; words carry the meaning, the colour only repeats it. */
export function labelChip(item: Subscription): { text: string; tone: "danger" | "amber" | "primary" } | null {
  const label: AttentionLabel | null = item.label;
  switch (label) {
    case null:
      return null;
    case "went-up": {
      const rise = item.series.flags.wentUp;
      return { text: `Went up ${rise === null ? "" : shortRand(rise.toCents - rise.fromCents)}`.trim(), tone: "danger" };
    }
    case "possible-duplicate":
      return { text: "Possible duplicate", tone: "amber" };
    case "new":
      return { text: "New this month", tone: "primary" };
    case "check-it":
      return { text: "Check it", tone: "amber" };
    default: {
      const unhandled: never = label;
      throw new Error(`Unhandled label: ${String(unhandled)}`);
    }
  }
}

/** The grey line under a row's name (design 14). `alsoPaidFrom`: names of the other accounts paying this merchant. */
export function rowSubtitle(item: Subscription, alsoPaidFrom: readonly string[] = []): string {
  if (item.status !== "active") {
    return `${item.status === "cancelled" ? "Cancelled" : "Ignored"} · last charged ${formatDayMonth(item.lastCharged)}`;
  }
  const first = item.series.occurrences[0];
  switch (item.label) {
    case "went-up": {
      const rise = item.series.flags.wentUp;
      const kind = item.series.evidence.marker === "debit-order" ? " · debit order" : "";
      return rise === null ? kindLabel(item) : `Up from ${formatRand(rise.fromCents)} in ${monthName(rise.on)}${kind}`;
    }
    case "possible-duplicate":
      if (item.chargesPerPeriod === 1) return `Also paid from ${alsoPaidFrom.join(" and ") || "another account"}. Need both?`;
      return `${String(item.chargesPerPeriod)} charges of ${formatRand(item.chargeAmount.cents)} on ${formatDayMonth(item.lastCharged)}. Two accounts?`;
    case "new":
      return `First charged on ${formatDayMonth(first?.date ?? item.lastCharged)}`;
    case "check-it":
      return `Charged every month since ${monthName(first?.date ?? item.lastCharged)}. Still watching? You decide.`;
    case null:
      return `${kindLabel(item)} · next ${formatDayMonth(item.nextCharge)}`;
    default: {
      const unhandled: never = item.label;
      throw new Error(`Unhandled label: ${String(unhandled)}`);
    }
  }
}

const PERIOD_NOUN: Record<Cadence, [string, string]> = { weekly: ["week", "weeks"], monthly: ["month", "months"], yearly: ["year", "years"] };

function count(n: number, [one, many]: [string, string]): string {
  return `${String(n)} ${n === 1 ? one : many}`;
}

function scheduleReason(evidence: RecurringEvidence): string {
  const { cadence, anchorDay, maxDriftDays, onlyWorkingDayShifts } = evidence;
  const when = cadence === "weekly" ? `on a ${WEEKDAYS[anchorDay] ?? ""}` : `on the ${ordinal(anchorDay)}`;
  if (maxDriftDays === 0) return `Always charged ${when}`;
  if (maxDriftDays <= 1) return `Always charged ${when}, give or take a day`;
  if (onlyWorkingDayShifts) return `Charged ${when}, or the next working day after a weekend or public holiday`;
  return `Charged around the ${cadence === "weekly" ? "same day each week" : ordinal(anchorDay)} (within ${count(maxDriftDays, ["day", "days"])})`;
}

/** "Why we think it's recurring": plain sentences from the detector's evidence (design 15). */
export function recurringReasons(evidence: RecurringEvidence): string[] {
  const { cadence, occurrences, periods, skippedPeriods, marker, priceChanges } = evidence;
  const reasons: string[] = [];
  if (occurrences === 1) reasons.push("Charged once so far, this payday cycle");
  else if (skippedPeriods === 0) reasons.push(`Same merchant every ${PERIOD_NOUN[cadence][0]} for ${count(periods, PERIOD_NOUN[cadence])}`);
  else reasons.push(`Same merchant ${String(occurrences)} times in ${count(periods, PERIOD_NOUN[cadence])} (${String(skippedPeriods)} skipped)`);
  if (occurrences > 1) reasons.push(scheduleReason(evidence));
  if (occurrences > 1 && priceChanges.length === 0) reasons.push("Same amount every time");
  if (priceChanges.length > 0) reasons.push(`Price changed ${priceChanges.length === 1 ? "once" : `${String(priceChanges.length)} times`}`);
  if (marker === "debit-order") reasons.push("Marked as a debit order on your statement");
  if (marker === "recurring-card") reasons.push("Marked as a recurring card payment on your statement");
  return reasons;
}

/** The line under "Price history". */
export function historySummary(item: Subscription, points: readonly PricePoint[]): string {
  const rise = item.series.flags.wentUp;
  const change = item.series.evidence.priceChanges.at(-1);
  if (rise !== null || change !== undefined) {
    const latest = rise ?? change;
    if (latest !== undefined) {
      const percent = ((latest.toCents - latest.fromCents) * 100) / latest.fromCents;
      const signed = `${percent > 0 ? "+" : "−"}${Math.abs(percent).toFixed(1)}%`;
      return `Went from ${formatRand(latest.fromCents)} to ${formatRand(latest.toCents)} in ${monthName(latest.on)} (${signed}).`;
    }
  }
  const charged = points.filter((point) => point.amountCents !== null).length;
  return `The same ${formatRand(item.chargeAmount.cents)} each time, ${count(charged, ["charge", "charges"])} shown.`;
}

/** "▲ R60 since Nov" next to the detail price. */
export function riseBadge(item: Subscription): string | null {
  const rise = item.series.flags.wentUp;
  return rise === null ? null : `▲ ${shortRand(rise.toCents - rise.fromCents)} since ${shortMonth(rise.on)}`;
}

/** The bar label: "Jul" for monthly, "3 Dec" for weekly, "2026" for yearly. */
export function periodLabel(cadence: Cadence, period: IsoDate): string {
  if (cadence === "monthly") return shortMonth(period);
  if (cadence === "yearly") return period.slice(0, 4);
  return formatDayMonth(period);
}

/** "Netflix, DStv and Virgin Active make up 62% of it." */
export function biggestLine(names: readonly string[], sharePercent: number): string {
  const list = names.length > 1 ? `${names.slice(0, -1).join(", ")} and ${names.at(-1) ?? ""}` : (names[0] ?? "");
  return `${list} make up ${String(sharePercent)}% of it.`;
}
