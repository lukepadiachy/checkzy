import type { CategoryId } from "./transaction";

/** A spending category as stored on the device (picker order is `sortOrder`). */
export interface Category {
  readonly id: CategoryId;
  readonly label: string;
  readonly sortOrder: number;
}

/** The 16 seeded category ids in picker order (same as migration 0001; a test keeps them in sync). */
export const DEFAULT_CATEGORY_IDS = [
  "groceries",
  "takeaways",
  "transport-fuel",
  "airtime-data",
  "electricity",
  "rent-home",
  "medical-health",
  "insurance",
  "subscriptions",
  "shopping",
  "entertainment",
  "bank-fees",
  "transfers",
  "savings",
  "income",
  "other",
] as const;

export type DefaultCategoryId = (typeof DEFAULT_CATEGORY_IDS)[number];
