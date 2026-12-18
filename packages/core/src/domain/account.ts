import type { Statement } from "./statement";

/** One bank account, known only by its bank and the hash of its number (the number is never stored). */
export type AccountId = string;

export interface Account {
  readonly id: AccountId;
  readonly bankId: string;
  /** 1, 2, ... in import order when the user has several accounts at this bank; null when it is the only one. */
  readonly number: number | null;
}

/** The database builds the same id in SQL (`accountIdSql`). */
export function accountIdOf({ bankId, accountRef }: Pick<Statement, "bankId" | "accountRef">): AccountId {
  return `${bankId}:${accountRef ?? ""}`;
}

/** The accounts behind the imported statements, first imported first. */
export function accountsOf(statements: readonly Pick<Statement, "bankId" | "accountRef" | "importedAt">[]): Account[] {
  const banks = new Map<AccountId, string>();
  for (const statement of [...statements].sort((a, b) => a.importedAt.localeCompare(b.importedAt))) {
    banks.set(accountIdOf(statement), statement.bankId);
  }
  const all = [...banks].map(([id, bankId]) => ({ id, bankId }));
  return all.map(({ id, bankId }) => {
    const atBank = all.filter((account) => account.bankId === bankId);
    return { id, bankId, number: atBank.length > 1 ? atBank.findIndex((account) => account.id === id) + 1 : null };
  });
}
