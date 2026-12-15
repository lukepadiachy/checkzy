import { addDays, isoDate, SUNDAY, weekday } from "./calendar";
import type { IsoDate } from "./transaction";

/*
 * South African public holidays, per the Public Holidays Act 36 of 1994:
 * - the twelve fixed and Easter-based holidays in the Act's schedule, and
 * - section 2(1): "Whenever any public holiday falls on a Sunday, the Monday following on it
 *   shall be a public holiday." When that Monday is already a holiday (Christmas on a Sunday,
 *   with the Day of Goodwill on the Monday), the Act adds no further day.
 *
 * Not covered: one-off days the President declares (election days, e.g. 29 May 2024). They
 * are announced weeks ahead and cannot be computed.
 */

export interface PublicHoliday {
  readonly date: IsoDate;
  readonly name: string;
}

/** Fixed-date holidays from the Act's schedule: [month, day, name]. */
const FIXED_HOLIDAYS: readonly (readonly [number, number, string])[] = [
  [1, 1, "New Year's Day"],
  [3, 21, "Human Rights Day"],
  [4, 27, "Freedom Day"],
  [5, 1, "Workers' Day"],
  [6, 16, "Youth Day"],
  [8, 9, "National Women's Day"],
  [9, 24, "Heritage Day"],
  [12, 16, "Day of Reconciliation"],
  [12, 25, "Christmas Day"],
  [12, 26, "Day of Goodwill"],
];

/**
 * Easter Sunday in the Gregorian calendar (Anonymous Gregorian algorithm, also known as the
 * Meeus/Jones/Butcher computus). Valid for every Gregorian year.
 */
export function easterSunday(year: number): IsoDate {
  const a = year % 19;
  const b = Math.floor(year / 100);
  const c = year % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31);
  const day = ((h + l - 7 * m + 114) % 31) + 1;
  return isoDate(year, month, day);
}

/** Every South African public holiday in a year, in date order, including Sunday-to-Monday days. */
export function saPublicHolidays(year: number): readonly PublicHoliday[] {
  const easter = easterSunday(year);
  const scheduled: PublicHoliday[] = [
    ...FIXED_HOLIDAYS.map(([month, day, name]) => ({ date: isoDate(year, month, day), name })),
    { date: addDays(easter, -2), name: "Good Friday" },
    { date: addDays(easter, 1), name: "Family Day" },
  ];
  const scheduledDates = new Set(scheduled.map((holiday) => holiday.date));
  const observed = scheduled
    .filter((holiday) => weekday(holiday.date) === SUNDAY)
    .map((holiday) => ({ date: addDays(holiday.date, 1), name: `${holiday.name} (observed)` }))
    .filter((holiday) => !scheduledDates.has(holiday.date));
  return [...scheduled, ...observed].sort((x, y) => x.date.localeCompare(y.date));
}

const cache = new Map<number, ReadonlySet<IsoDate>>();

export function isSaPublicHoliday(date: IsoDate): boolean {
  const year = Number(date.slice(0, 4));
  let dates = cache.get(year);
  if (dates === undefined) {
    dates = new Set(saPublicHolidays(year).map((holiday) => holiday.date));
    cache.set(year, dates);
  }
  return dates.has(date);
}
