import { daysBetween } from "./calendar";
import type { Statement } from "./statement";
import type { IsoDate } from "./transaction";

/** A statement ending today or yesterday is current (banks often only offer up to yesterday); older is stale. */
export const STALE_STATEMENT_AFTER_DAYS = 1;

/** The last day the newest imported statement covers, or null when none was imported. */
export function newestStatementEnd(statements: readonly Pick<Statement, "periodEnd">[]): IsoDate | null {
  let newest: IsoDate | null = null;
  for (const statement of statements) {
    if (newest === null || statement.periodEnd > newest) newest = statement.periodEnd;
  }
  return newest;
}

/**
 * The newest statement's end date when it is more than STALE_STATEMENT_AFTER_DAYS before `today`
 * (Home's "import a newer one" hint, CHE-14); null when it is recent or no statement was imported.
 */
export function staleStatementEnd(statements: readonly Pick<Statement, "periodEnd">[], today: IsoDate): IsoDate | null {
  const newest = newestStatementEnd(statements);
  if (newest === null) return null;
  return daysBetween(newest, today) > STALE_STATEMENT_AFTER_DAYS ? newest : null;
}
