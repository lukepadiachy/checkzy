import type { PaydayRule } from "@checkzy/core";

/** 1st, 2nd, 3rd, 4th ... 11th, 12th, 13th ... 21st, 22nd, 23rd ... 31st. */
export function ordinal(day: number): string {
  const lastTwo = day % 100;
  if (lastTwo >= 11 && lastTwo <= 13) return `${day}th`;
  switch (day % 10) {
    case 1:
      return `${day}st`;
    case 2:
      return `${day}nd`;
    case 3:
      return `${day}rd`;
    default:
      return `${day}th`;
  }
}

/** Settings row value (17 Settings): "25th of the month". */
export function describePayday(rule: PaydayRule): string {
  switch (rule.kind) {
    case "day-of-month":
      return `${ordinal(rule.day)} of the month`;
    case "last-working-day":
      return "Last working day of the month";
    default: {
      const unhandled: never = rule;
      throw new Error(`Unhandled payday rule: ${JSON.stringify(unhandled)}`);
    }
  }
}
