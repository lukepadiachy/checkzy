import { addDays, daysBetween, daysInMonth, isoDate, isWeekend, parseIsoDate, shiftMonth } from "./calendar";
import { isSaPublicHoliday } from "./sa-public-holidays";
import type { IsoDate } from "./transaction";

/**
 * When the user gets paid.
 * - `day-of-month`: a set day (1-31). A day past the end of a short month means that month's
 *   last day (the 31st in November is the 30th). The day is used as given, even on a weekend
 *   or holiday: the user picked a date, and the 25th of December is still "the 25th".
 * - `last-working-day`: the last Monday to Friday of the month that is not a South African
 *   public holiday (31 Oct 2026 is a Saturday, so that payday is Friday 30 Oct).
 */
export type PaydayRule =
  | { readonly kind: "day-of-month"; readonly day: number }
  | { readonly kind: "last-working-day" };

/** Payday from one payday up to (and including) the day before the next. */
export interface PaydayCycle {
  readonly start: IsoDate;
  readonly end: IsoDate;
}

export const FIRST_DAY_OF_MONTH = 1;
export const LAST_DAY_OF_MONTH = 31;

/** The common South African payday, and the onboarding default. */
export const DEFAULT_PAYDAY_DAY = 25;
export const DEFAULT_PAYDAY_RULE: PaydayRule = { kind: "day-of-month", day: DEFAULT_PAYDAY_DAY };

export const LAST_WORKING_DAY: PaydayRule = { kind: "last-working-day" };

export function isDayOfMonth(day: number): boolean {
  return Number.isInteger(day) && day >= FIRST_DAY_OF_MONTH && day <= LAST_DAY_OF_MONTH;
}

export function dayOfMonthRule(day: number): PaydayRule {
  if (!isDayOfMonth(day)) throw new RangeError(`Payday must be a whole day from 1 to 31, got ${day}`);
  return { kind: "day-of-month", day };
}

function isWorkingDay(date: IsoDate): boolean {
  return !isWeekend(date) && !isSaPublicHoliday(date);
}

function lastWorkingDayOf(year: number, month: number): IsoDate {
  let date = isoDate(year, month, daysInMonth(year, month));
  while (!isWorkingDay(date)) date = addDays(date, -1);
  return date;
}

/** The payday that falls in a given month (month 1-12). */
export function paydayInMonth(rule: PaydayRule, year: number, month: number): IsoDate {
  switch (rule.kind) {
    case "day-of-month":
      return isoDate(year, month, Math.min(rule.day, daysInMonth(year, month)));
    case "last-working-day":
      return lastWorkingDayOf(year, month);
    default: {
      const unhandled: never = rule;
      throw new Error(`Unhandled payday rule: ${JSON.stringify(unhandled)}`);
    }
  }
}

/**
 * The cycle `today` is in: from the most recent payday on or before today, to the day before
 * the next payday. Every payday falls in its own month, so the cycle starts in this month or
 * the one before.
 */
export function cycleFor(rule: PaydayRule, today: IsoDate): PaydayCycle {
  const { year, month } = parseIsoDate(today);
  const thisMonths = paydayInMonth(rule, year, month);
  const paidThisMonth = thisMonths <= today;
  const startMonth = paidThisMonth ? { year, month } : shiftMonth(year, month, -1);
  const nextMonth = shiftMonth(startMonth.year, startMonth.month, 1);
  const start = paidThisMonth ? thisMonths : paydayInMonth(rule, startMonth.year, startMonth.month);
  const nextPayday = paidThisMonth ? paydayInMonth(rule, nextMonth.year, nextMonth.month) : thisMonths;
  return { start, end: addDays(nextPayday, -1) };
}

/** The cycle just before `cycle` (it ends the day before this one starts). */
export function previousCycle(rule: PaydayRule, cycle: PaydayCycle): PaydayCycle {
  return cycleFor(rule, addDays(cycle.start, -1));
}

/** Days left in the cycle, counting today: 16 Dec in a cycle ending 24 Dec is 9 days. */
export function daysToPayday(cycle: PaydayCycle, today: IsoDate): number {
  return daysBetween(today, cycle.end) + 1;
}
