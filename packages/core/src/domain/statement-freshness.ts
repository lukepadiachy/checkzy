import { accountIdOf, type AccountId } from "./account";
import { daysBetween } from "./calendar";
import type { Statement } from "./statement";
import type { IsoDate } from "./transaction";

/** A statement ending today or yesterday is current (banks often only offer up to yesterday); older is stale. */
export const STALE_STATEMENT_AFTER_DAYS = 1;

export interface StaleAccount {
  readonly accountId: AccountId;
  /** The last day its newest statement covers. */
  readonly end: IsoDate;
}

/**
 * The accounts whose newest statement ends more than STALE_STATEMENT_AFTER_DAYS before `today` (Home's "import a
 * newer one" hint, CHE-14 and CHE-22), oldest first. An account with nothing since `since` is treated as closed
 * and left out, unless every account is that old: then only the newest is named.
 */
export function staleAccounts(
  statements: readonly Pick<Statement, "bankId" | "accountRef" | "periodEnd">[],
  today: IsoDate,
  since: IsoDate,
): StaleAccount[] {
  const ends = new Map<AccountId, IsoDate>();
  for (const statement of statements) {
    const id = accountIdOf(statement);
    const known = ends.get(id);
    if (known === undefined || statement.periodEnd > known) ends.set(id, statement.periodEnd);
  }
  const all = [...ends]
    .map(([accountId, end]) => ({ accountId, end }))
    .sort((a, b) => a.end.localeCompare(b.end) || a.accountId.localeCompare(b.accountId));
  const inUse = all.filter(({ end }) => end >= since);
  return (inUse.length > 0 ? inUse : all.slice(-1)).filter(({ end }) => daysBetween(end, today) > STALE_STATEMENT_AFTER_DAYS);
}
