import { money, type Transaction } from "@checkzy/core";

export function aTransaction(overrides: Partial<Transaction> & Pick<Transaction, "id">): Transaction {
  return {
    date: "2026-11-25",
    description: "POS PURCHASE SAMPLE GROCER",
    amount: money(-34260),
    balance: money(1_000_000),
    categoryId: "groceries",
    categorySource: "rule",
    statementId: null,
    ...overrides,
  };
}
