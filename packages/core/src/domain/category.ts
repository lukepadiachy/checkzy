import type { CategoryId } from "./transaction";

/** A spending category as stored on the device (picker order is `sortOrder`). */
export interface Category {
  readonly id: CategoryId;
  readonly label: string;
  readonly sortOrder: number;
}
