import type { CategoryId, IsoDate, RecurringSummary, SpendChange, SpendingBreakdown } from "@checkzy/core";
import { formatDayMonth } from "@checkzy/ui";
import { findCategory } from "../transactions/categories";

/** A category's name on Home; spending with no category yet is "Needs a category". */
export function categoryLabel(categoryId: CategoryId | null): string {
  return findCategory(categoryId)?.label ?? "Needs a category";
}

/** The badge next to a category ("▲ 38%", "▼ 18%", "New") and what a screen reader hears. */
export type ChangeBadge = { readonly text: string; readonly spoken: string; readonly tone: "up" | "down" | "new" };

export function changeBadge(change: SpendChange): ChangeBadge | null {
  switch (change.kind) {
    case "no-history":
    case "unchanged":
      return null;
    case "new":
      return { text: "New", spoken: "new this cycle", tone: "new" };
    case "up":
      return { text: `▲ ${change.percent}%`, spoken: `up ${change.percent}% on last cycle`, tone: "up" };
    case "down":
      return { text: `▼ ${change.percent}%`, spoken: `down ${change.percent}% on last cycle`, tone: "down" };
    default: {
      const unhandled: never = change;
      throw new Error(`Unhandled change: ${JSON.stringify(unhandled)}`);
    }
  }
}

/** "Rent & Home is your biggest category at 30%. Takeaways grew the most." */
export function whereItWentSummary(breakdown: SpendingBreakdown): string | null {
  const [largest] = breakdown.top;
  if (largest === undefined || breakdown.biggestSharePercent === null) return null;
  const biggest = `${categoryLabel(largest.categoryId)} is your biggest category at ${breakdown.biggestSharePercent}%.`;
  return breakdown.grewMost === null ? biggest : `${biggest} ${categoryLabel(breakdown.grewMost.categoryId)} grew the most.`;
}

/** An out-of-date account: its name (null when the user has only one) and its newest statement's last day. */
export interface StaleStatement {
  readonly account: string | null;
  readonly end: IsoDate;
}

/** "Your statement ends 30 Nov.", "Your FNB statement ends 30 Nov 2025." or "Your FNB and Capitec statements are out of date." */
export function statementEndsText(stale: readonly StaleStatement[], today: IsoDate): string {
  const [only] = stale;
  if (only === undefined || stale.length > 1) {
    const names = stale.flatMap(({ account }) => account ?? []);
    return `Your ${names.slice(0, -1).join(", ")} and ${names.at(-1) ?? ""} statements are out of date.`;
  }
  const { account, end } = only;
  const year = end.slice(0, 4);
  const date = year === today.slice(0, 4) ? formatDayMonth(end) : `${formatDayMonth(end)} ${year}`;
  return `Your ${account === null ? "" : `${account} `}statement ends ${date}.`;
}

/** Two letters for the merchant tile: "Checkers" is "Ch", "Uber Eats" is "Ue". */
export function merchantInitials(name: string): string {
  const words = name.split(/\s+/).map((word) => word.match(/\p{L}/gu) ?? []).filter((letters) => letters.length > 0);
  const [first = [], second] = words;
  const secondLetter = second === undefined ? first.at(1) : second.at(0);
  return `${(first.at(0) ?? "").toUpperCase()}${(secondLetter ?? "").toLowerCase()}`;
}

export function timesPaid(payments: number): string {
  return payments === 1 ? "Paid once" : `Paid ${payments} times`;
}

/** "1 went up · 1 possible duplicate · 1 new"; empty parts are left out. */
export function recurringFlags(summary: RecurringSummary): string {
  const parts = [
    summary.wentUp > 0 ? `${summary.wentUp} went up` : null,
    summary.possibleDuplicates > 0
      ? `${summary.possibleDuplicates} possible duplicate${summary.possibleDuplicates === 1 ? "" : "s"}`
      : null,
    summary.newCount > 0 ? `${summary.newCount} new` : null,
  ];
  return parts.filter((part) => part !== null).join(" · ");
}
