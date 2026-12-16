const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"] as const;

/** "25 Nov" from "2026-11-25". A calendar date, so no time zone is involved. */
export function formatDayMonth(isoDate: string): string {
  const match = /^\d{4}-(\d{2})-(\d{2})$/.exec(isoDate);
  const month = match ? MONTHS[Number(match[1]) - 1] : undefined;
  if (match === null || month === undefined) throw new RangeError(`Not an ISO date: ${isoDate}`);
  return `${Number(match[2])} ${month}`;
}

/** A payday cycle as the designs show it: "25 Nov → 24 Dec". */
export function formatCycleRange(start: string, end: string): string {
  return `${formatDayMonth(start)} → ${formatDayMonth(end)}`;
}

/** A statement period: "11 Sep → 11 Dec 2026", with both years when they differ. */
export function formatDateRange(start: string, end: string): string {
  const [startYear, endYear] = [start.slice(0, 4), end.slice(0, 4)];
  const from = startYear === endYear ? formatDayMonth(start) : `${formatDayMonth(start)} ${startYear}`;
  return `${from} → ${formatDayMonth(end)} ${endYear}`;
}

/** A statement as Settings lists it (17 Settings): "Sep → Dec 2026", or "Nov 2025 → Jan 2026" across a year. */
export function formatMonthRange(start: string, end: string): string {
  const month = (isoDate: string) => formatDayMonth(isoDate).split(" ")[1] ?? "";
  const [startYear, endYear] = [start.slice(0, 4), end.slice(0, 4)];
  const from = startYear === endYear ? month(start) : `${month(start)} ${startYear}`;
  return `${from} → ${month(end)} ${endYear}`;
}
