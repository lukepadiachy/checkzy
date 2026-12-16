import { merchantKey, type MerchantRule } from "../domain/merchant";
import type { CategoryId, Transaction } from "../domain/transaction";
import type { MerchantNormaliser } from "../ports/merchant-normaliser";
import type { MerchantRuleRepository } from "../ports/merchant-rule-repository";
import type { TransactionRepository } from "../ports/transaction-repository";

export interface CategoriseTransactionDeps {
  readonly transactions: Pick<
    TransactionRepository,
    "findById" | "setCategory" | "setCategoryForMerchant" | "countForMerchant"
  >;
  readonly merchantRules: Pick<MerchantRuleRepository, "findByMerchantKey" | "save" | "delete">;
  readonly merchants: MerchantNormaliser;
}

/** What 12 Transaction detail shows for "Apply to all <merchant> transactions". */
export interface MerchantRuleStatus {
  readonly merchantKey: string;
  readonly merchantName: string;
  /** Transactions of this merchant now (the rule also covers future imports). */
  readonly transactionCount: number;
  /** The user's rule for this merchant, when "Apply to all" is on. */
  readonly rule: MerchantRule | null;
}

export class TransactionNotFoundError extends Error {
  override readonly name = "TransactionNotFoundError";
}

async function load(deps: CategoriseTransactionDeps, transactionId: string): Promise<Transaction> {
  const transaction = await deps.transactions.findById(transactionId);
  if (transaction === null) throw new TransactionNotFoundError("The transaction does not exist");
  return transaction;
}

function merchantOf(deps: CategoriseTransactionDeps, transaction: Transaction) {
  const key = merchantKey(transaction.description, deps.merchants);
  return key === null ? null : { key, name: deps.merchants.merchantName(transaction.description) };
}

/** null when the transaction has no merchant to apply a rule to (a fee part, or no name). */
export async function merchantRuleStatus(
  deps: CategoriseTransactionDeps,
  transaction: Transaction,
): Promise<MerchantRuleStatus | null> {
  const merchant = merchantOf(deps, transaction);
  if (merchant === null) return null;
  const [transactionCount, rule] = await Promise.all([
    deps.transactions.countForMerchant(merchant.key),
    deps.merchantRules.findByMerchantKey(merchant.key),
  ]);
  return { merchantKey: merchant.key, merchantName: merchant.name, transactionCount, rule };
}

async function applyRule(
  deps: CategoriseTransactionDeps,
  merchant: { key: string; name: string },
  categoryId: CategoryId,
): Promise<number> {
  // Rule first: if the rows fail to update, saving again repairs them; the reverse could leave rows without a rule.
  await deps.merchantRules.save({ merchantKey: merchant.key, merchantName: merchant.name, categoryId });
  return deps.transactions.setCategoryForMerchant(merchant.key, { categoryId, source: "user" });
}

/**
 * The user picks a category (13 Category picker). With "Apply to all" on for this merchant,
 * the rule and every transaction of the merchant change too. Returns how many rows changed.
 */
export async function changeCategory(
  deps: CategoriseTransactionDeps,
  transactionId: string,
  categoryId: CategoryId,
): Promise<number> {
  const transaction = await load(deps, transactionId);
  const merchant = merchantOf(deps, transaction);
  const rule = merchant === null ? null : await deps.merchantRules.findByMerchantKey(merchant.key);
  if (merchant !== null && rule !== null) return applyRule(deps, merchant, categoryId);
  await deps.transactions.setCategory(transactionId, { categoryId, source: "user" });
  return 1;
}

/** "Apply to all" switched on: every transaction of the merchant, now and in future imports, gets this one's category. */
export async function applyToMerchant(deps: CategoriseTransactionDeps, transactionId: string): Promise<number> {
  const transaction = await load(deps, transactionId);
  const merchant = merchantOf(deps, transaction);
  if (merchant === null) throw new RangeError("This transaction has no merchant to apply a rule to");
  if (transaction.categoryId === null) throw new RangeError("Choose a category before applying it to the merchant");
  return applyRule(deps, merchant, transaction.categoryId);
}

/** "Apply to all" switched off: future imports stop using the rule; categories already set stay. */
export async function stopApplyingToMerchant(deps: CategoriseTransactionDeps, transactionId: string): Promise<void> {
  const transaction = await load(deps, transactionId);
  const merchant = merchantOf(deps, transaction);
  if (merchant !== null) await deps.merchantRules.delete(merchant.key);
}
