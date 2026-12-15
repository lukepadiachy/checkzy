import type { SettingsRepository } from "@checkzy/core";
import { eq } from "drizzle-orm";
import type { CheckzyDatabase } from "../proxy";
import { settings } from "../schema";

export function createSettingsRepository(getDb: () => Promise<CheckzyDatabase>): SettingsRepository {
  return {
    async get(key) {
      const db = await getDb();
      const [row] = await db.select({ value: settings.value }).from(settings).where(eq(settings.key, key)).limit(1);
      return row?.value ?? null;
    },

    async set(key, value) {
      const db = await getDb();
      await db.insert(settings).values({ key, value }).onConflictDoUpdate({ target: settings.key, set: { value } });
    },
  };
}
