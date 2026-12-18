import { accountIdOf, accountsOf, type Account, type AccountId, type Statement } from "@checkzy/core";
import { BANK_NAMES } from "../import/banks";
import { useImportedStatements } from "../import/queries";

export interface AccountNames {
  readonly list: readonly { readonly id: AccountId; readonly name: string }[];
  /** With one account, screens don't say which account a row came from. */
  readonly several: boolean;
  /** "FNB"; null for an unknown account. */
  nameOf(id: AccountId | null): string | null;
  nameOfStatement(statementId: string | null): string | null;
}

/** "FNB", or "Capitec 2" when the user has more than one Capitec account. */
function accountName({ bankId, number }: Account): string {
  const bank = BANK_NAMES[bankId] ?? bankId;
  return number === null ? bank : `${bank} ${String(number)}`;
}

export function accountNames(statements: readonly Statement[]): AccountNames {
  const list = accountsOf(statements).map((account) => ({ id: account.id, name: accountName(account) }));
  const names = new Map(list.map(({ id, name }) => [id, name]));
  const accountByStatement = new Map(statements.map((statement) => [statement.id, accountIdOf(statement)]));
  const nameOf = (id: AccountId | null | undefined) => (id === null || id === undefined ? null : (names.get(id) ?? null));
  return {
    list,
    several: list.length > 1,
    nameOf,
    nameOfStatement: (statementId) => (statementId === null ? null : nameOf(accountByStatement.get(statementId))),
  };
}

/** The accounts behind the imported statements; none while they load. */
export function useAccountNames(): AccountNames {
  return accountNames(useImportedStatements().data ?? []);
}
