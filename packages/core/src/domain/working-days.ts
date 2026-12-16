import { addDays, isWeekend } from "./calendar";
import { isSaPublicHoliday } from "./sa-public-holidays";
import type { IsoDate } from "./transaction";

/** Monday to Friday and not a South African public holiday: the days banks process debit orders. */
export function isWorkingDay(date: IsoDate): boolean {
  return !isWeekend(date) && !isSaPublicHoliday(date);
}

/** `date` itself when it is a working day, otherwise the next one (a debit order due on Sunday runs on Monday). */
export function workingDayOnOrAfter(date: IsoDate): IsoDate {
  let day = date;
  while (!isWorkingDay(day)) day = addDays(day, 1);
  return day;
}

/** `date` itself when it is a working day, otherwise the one before (some collectors run early instead). */
export function workingDayOnOrBefore(date: IsoDate): IsoDate {
  let day = date;
  while (!isWorkingDay(day)) day = addDays(day, -1);
  return day;
}
