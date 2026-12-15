import type { IsoDate } from "@checkzy/core";

const NAMES = new Intl.DateTimeFormat("en-ZA", { weekday: "short", month: "short", timeZone: "UTC" });

/**
 * "Wed 11 Dec" for a statement date, with the year added when it is not this year
 * ("Mon 1 Mar 2021"). Statement dates have no time zone, so they are read as UTC calendar dates.
 * Built from parts because en-ZA's own pattern pads the day ("01") and adds a comma.
 */
export function formatDay(date: IsoDate, today: Date): string {
  const [year, month, day] = date.split("-").map(Number);
  if (year === undefined || month === undefined || day === undefined) return date;
  const parts = NAMES.formatToParts(new Date(Date.UTC(year, month - 1, day)));
  const name = (type: Intl.DateTimeFormatPartTypes) => parts.find((part) => part.type === type)?.value ?? "";
  const label = `${name("weekday")} ${day} ${name("month")}`;
  return year === today.getFullYear() ? label : `${label} ${year}`;
}
