import type { Category } from "../domain/category";

export interface CategoryRepository {
  /** Every category, in picker order. */
  list(): Promise<readonly Category[]>;
}
