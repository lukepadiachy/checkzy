import type { Statement } from "@checkzy/core";
import { formatMonthRange } from "@checkzy/ui";
import type { AccountNames } from "../accounts/accounts";

/** "Capitec · Sep → Dec 2026", as 17 Settings lists a statement. */
export function statementLabel(statement: Statement, accounts: AccountNames): string {
  return `${accounts.nameOfStatement(statement.id) ?? statement.bankId} · ${formatMonthRange(statement.periodStart, statement.periodEnd)}`;
}
