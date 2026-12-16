import type { SubscriptionState } from "../domain/subscriptions";

/** The user's cancelled / ignored / reminder choices, one row per subscription. */
export interface SubscriptionStateRepository {
  list(): Promise<readonly SubscriptionState[]>;
  /** null when the user has not touched it (active, no reminder). */
  find(id: string): Promise<SubscriptionState | null>;
  /** Inserts or replaces. */
  save(state: SubscriptionState): Promise<void>;
  /** Forgets every choice ("Delete all my data", and the dev reseed). */
  deleteAll(): Promise<void>;
}
