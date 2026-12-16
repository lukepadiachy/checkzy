import { isSubscriptionStatus, type SubscriptionState, type SubscriptionStateRepository } from "@checkzy/core";
import { asc, eq } from "drizzle-orm";
import type { CheckzyDatabase } from "../proxy";
import { subscriptionStates } from "../schema";

type StateRow = Pick<typeof subscriptionStates.$inferSelect, "id" | "status" | "reminder">;

function toState(row: StateRow): SubscriptionState {
  // The CHECK constraint allows only known statuses; anything else reads as active.
  return { id: row.id, status: isSubscriptionStatus(row.status) ? row.status : "active", reminder: row.reminder === 1 };
}

export function createSubscriptionStateRepository(
  getDb: () => Promise<CheckzyDatabase>,
  now: () => Date = () => new Date(),
): SubscriptionStateRepository {
  const columns = { id: subscriptionStates.id, status: subscriptionStates.status, reminder: subscriptionStates.reminder };
  return {
    async list() {
      const db = await getDb();
      return (await db.select(columns).from(subscriptionStates).orderBy(asc(subscriptionStates.id))).map(toState);
    },

    async find(id) {
      const db = await getDb();
      const [row] = await db.select(columns).from(subscriptionStates).where(eq(subscriptionStates.id, id)).limit(1);
      return row === undefined ? null : toState(row);
    },

    async save(state) {
      const db = await getDb();
      const values = { status: state.status, reminder: state.reminder ? 1 : 0, updatedAt: now().toISOString() };
      await db
        .insert(subscriptionStates)
        .values({ id: state.id, ...values })
        .onConflictDoUpdate({ target: subscriptionStates.id, set: values });
    },

    async deleteAll() {
      const db = await getDb();
      await db.delete(subscriptionStates);
    },
  };
}
