import type { CategoryRepository } from "@checkzy/core";
import { asc } from "drizzle-orm";
import type { CheckzyDatabase } from "../proxy";
import { categories } from "../schema";

export function createCategoryRepository(getDb: () => Promise<CheckzyDatabase>): CategoryRepository {
  return {
    async list() {
      const db = await getDb();
      return db.select().from(categories).orderBy(asc(categories.sortOrder));
    },
  };
}
