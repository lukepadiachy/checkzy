import type { Transaction } from "./transaction";

/*
 * How Home (and every screen that totals money) classifies a transaction. One definition,
 * so Home's numbers always match Transactions for the same cycle.
 * - Fee: a row in the bank-fees category (CHE-6 stores the fee part of a payment as its own row).
 * - Spending: every other row that takes money out, transfers and savings included (money that left
 *   the account), fees excluded, the same as "Money out" on 07 Import result.
 * - Income: every other row that brings money in.
 * Home leaves out transfers between the user's own accounts (own-transfers.ts) before it totals anything.
 */

export const BANK_FEES_CATEGORY = "bank-fees";

export function isFee(transaction: Transaction): boolean {
  return transaction.categoryId === BANK_FEES_CATEGORY;
}

export function isSpending(transaction: Transaction): boolean {
  return !isFee(transaction) && transaction.amount.cents < 0;
}

export function isIncome(transaction: Transaction): boolean {
  return !isFee(transaction) && transaction.amount.cents > 0;
}

/** Money spent, as positive cents (R17 163.00 is 1716300). */
export function spentCents(transactions: readonly Transaction[]): number {
  return transactions.filter(isSpending).reduce((total, row) => total - row.amount.cents, 0);
}

export function incomeCents(transactions: readonly Transaction[]): number {
  return transactions.filter(isIncome).reduce((total, row) => total + row.amount.cents, 0);
}

/** Fees charged, as positive cents; a refunded fee lowers it. */
export function feeCents(transactions: readonly Transaction[]): number {
  return transactions.filter(isFee).reduce((total, row) => total - row.amount.cents, 0);
}
