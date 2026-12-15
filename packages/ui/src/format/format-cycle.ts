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
