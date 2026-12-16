import type { Statement } from "@checkzy/core";
import { formatMonthRange } from "@checkzy/ui";
import { BANK_NAMES } from "../import/banks";

/** "Capitec · Sep → Dec 2026", as 17 Settings lists a statement. */
export function statementLabel(statement: Statement): string {
  return `${BANK_NAMES[statement.bankId] ?? statement.bankId} · ${formatMonthRange(statement.periodStart, statement.periodEnd)}`;
}
