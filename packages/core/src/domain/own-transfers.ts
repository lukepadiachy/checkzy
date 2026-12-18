import type { AccountId } from "./account";
import { daysBetween } from "./calendar";
import type { Transaction } from "./transaction";

/*
 * Money moved between the user's own accounts is neither spending nor income (CHE-22). Statements do not say
 * so, so a transfer is a pair of rows in two imported accounts:
 * - Out: money out categorised as Transfers or Savings. A card purchase never matches.
 * - In: the same amount coming in, from TRANSFER_DAYS_BEFORE days before to TRANSFER_DAYS_AFTER days after
 *   (banks date the two sides differently, and a Friday payment can land on Monday).
 * - Each row is in one pair at most; the closest dates win.
 * The category is also how the user corrects a match: any other category they choose undoes it, and choosing
 * Transfers on a payment Checkzy missed lets it match.
 */

export const TRANSFER_DAYS_BEFORE = 1;
export const TRANSFER_DAYS_AFTER = 3;

const OWN_MONEY_CATEGORIES: ReadonlySet<string> = new Set(["transfers", "savings"]);
const INCOME_CATEGORY = "income";
/** Every category (plus none) a side of a transfer can have; other rows need not be read. */
export const TRANSFER_CATEGORIES: readonly string[] = [...OWN_MONEY_CATEGORIES, INCOME_CATEGORY];

export interface TransferCandidate extends Pick<Transaction, "id" | "date" | "amount" | "categoryId" | "categorySource"> {
  readonly accountId: AccountId;
}

/** The other side of a transfer, by transaction id. */
export interface OwnTransfer {
  readonly otherId: string;
  readonly otherAccountId: AccountId;
}

export type OwnTransfers = ReadonlyMap<string, OwnTransfer>;

function canBeOut({ amount, categoryId }: TransferCandidate): boolean {
  return amount.cents < 0 && categoryId !== null && OWN_MONEY_CATEGORIES.has(categoryId);
}

function canBeIn({ amount, categoryId, categorySource }: TransferCandidate): boolean {
  if (amount.cents <= 0) return false;
  if (categoryId === null || OWN_MONEY_CATEGORIES.has(categoryId)) return true;
  // The rules call most money in "income"; only the user saying so settles it.
  return categoryId === INCOME_CATEGORY && categorySource !== "user";
}

export function matchOwnTransfers(candidates: readonly TransferCandidate[]): OwnTransfers {
  const incoming = new Map<number, TransferCandidate[]>();
  for (const row of candidates.filter(canBeIn)) {
    const sameAmount = incoming.get(row.amount.cents);
    if (sameAmount === undefined) incoming.set(row.amount.cents, [row]);
    else sameAmount.push(row);
  }

  const pairs = candidates
    .filter(canBeOut)
    .flatMap((from) =>
      (incoming.get(-from.amount.cents) ?? []).map((to) => ({ from, to, days: daysBetween(from.date, to.date) })),
    )
    .filter(
      ({ from, to, days }) =>
        from.accountId !== to.accountId && days >= -TRANSFER_DAYS_BEFORE && days <= TRANSFER_DAYS_AFTER,
    )
    // Ids break ties, so the same data always gives the same pairs.
    .sort(
      (a, b) =>
        Math.abs(a.days) - Math.abs(b.days) ||
        a.from.date.localeCompare(b.from.date) ||
        a.from.id.localeCompare(b.from.id) ||
        a.to.id.localeCompare(b.to.id),
    );

  const matched = new Map<string, OwnTransfer>();
  for (const { from, to } of pairs) {
    if (matched.has(from.id) || matched.has(to.id)) continue;
    matched.set(from.id, { otherId: to.id, otherAccountId: to.accountId });
    matched.set(to.id, { otherId: from.id, otherAccountId: from.accountId });
  }
  return matched;
}
