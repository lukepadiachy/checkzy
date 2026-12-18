import { daysInMonth, isoDate, money, type IsoDate, type Money } from "@checkzy/core";

/** "1,234.56", "1,234.56Cr" or "1,234.56 Dr". */
const AMOUNT = /^(\d{1,3}(?:[ ,]\d{3})+|\d+)\.(\d{2})\s*(Cr|Dr)?$/;

const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];

/** Integer cents, or null when the text is not an amount. FNB marks money in with "Cr"; unmarked is money out. */
export function parseAmount(text: string): Money | null {
  const match = AMOUNT.exec(text);
  if (match === null) return null;
  const [, rands = "", cents = "", marker] = match;
  const value = Number(rands.replace(/[ ,]/g, "")) * 100 + Number(cents);
  return money(marker === "Cr" || value === 0 ? value : -value);
}

function toIsoDate(year: number, monthName: string, day: number): IsoDate | null {
  const month = MONTHS.indexOf(monthName.slice(0, 3).toLowerCase()) + 1;
  return month > 0 && day >= 1 && day <= daysInMonth(year, month) ? isoDate(year, month, day) : null;
}

export interface Period {
  readonly start: IsoDate;
  readonly end: IsoDate;
}

/** "1 July 2026 to 1 August 2026". */
export function parsePeriod(text: string): Period | null {
  const match = /^(\d{1,2}) ([a-z]+) (\d{4}) to (\d{1,2}) ([a-z]+) (\d{4})$/i.exec(text);
  if (match === null) return null;
  const [, startDay, startMonth = "", startYear, endDay, endMonth = "", endYear] = match;
  const start = toIsoDate(Number(startYear), startMonth, Number(startDay));
  const end = toIsoDate(Number(endYear), endMonth, Number(endDay));
  return start === null || end === null || start > end ? null : { start, end };
}

/** A row's "04 Jul" has no year: the one that puts it inside the statement period, or null when none does. */
export function parseRowDate(text: string, { start, end }: Period): IsoDate | null {
  const [day = "", monthName = ""] = text.split(" ");
  for (const year of [end.slice(0, 4), start.slice(0, 4)]) {
    const date = toIsoDate(Number(year), monthName, Number(day));
    if (date !== null && date >= start && date <= end) return date;
  }
  return null;
}
