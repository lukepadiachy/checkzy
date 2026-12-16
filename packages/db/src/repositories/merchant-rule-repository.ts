import type { MerchantRuleRepository } from "@checkzy/core";
import { asc, eq } from "drizzle-orm";
import type { CheckzyDatabase } from "../proxy";
import { merchantRules } from "../schema";

export function createMerchantRuleRepository(
  getDb: () => Promise<CheckzyDatabase>,
  now: () => Date = () => new Date(),
): MerchantRuleRepository {
  const columns = {
    merchantKey: merchantRules.merchantKey,
    merchantName: merchantRules.merchantName,
    categoryId: merchantRules.categoryId,
  };
  return {
    async list() {
      const db = await getDb();
      return db.select(columns).from(merchantRules).orderBy(asc(merchantRules.merchantKey));
    },

    async findByMerchantKey(merchantKey) {
      const db = await getDb();
      const [row] = await db.select(columns).from(merchantRules).where(eq(merchantRules.merchantKey, merchantKey)).limit(1);
      return row ?? null;
    },

    async save(rule) {
      const db = await getDb();
      const updatedAt = now().toISOString();
      await db
        .insert(merchantRules)
        .values({ ...rule, updatedAt })
        .onConflictDoUpdate({
          target: merchantRules.merchantKey,
          set: { merchantName: rule.merchantName, categoryId: rule.categoryId, updatedAt },
        });
    },

    async delete(merchantKey) {
      const db = await getDb();
      await db.delete(merchantRules).where(eq(merchantRules.merchantKey, merchantKey));
    },
  };
}
