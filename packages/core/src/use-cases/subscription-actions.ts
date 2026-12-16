import { localIsoDate } from "../domain/calendar";
import { money } from "../domain/money";
import {
  DEFAULT_SUBSCRIPTION_STATE,
  nextReminder,
  reminderNotificationId,
  type Subscription,
  type SubscriptionStatus,
} from "../domain/subscriptions";
import type { Clock } from "../ports/clock";
import type { Reminder, ReminderPermission, ReminderScheduler } from "../ports/reminder-scheduler";
import type { SubscriptionStateRepository } from "../ports/subscription-state-repository";
import type { SubscriptionHunter } from "./subscription-hunter";

export interface SubscriptionActionDeps {
  readonly subscriptions: Pick<SubscriptionHunter, "overview">;
  readonly states: SubscriptionStateRepository;
  readonly reminders: ReminderScheduler;
  readonly clock: Clock;
}

/** What turning a reminder on did; the toggle explains anything but "on" and "off". */
export type ReminderChange = "on" | "off" | "permission-denied" | "unsupported";

/** The reminders that should be pending right now: one per active subscription with its reminder on. */
export function remindersFor(active: readonly Subscription[], now: Date): Reminder[] {
  const today = localIsoDate(now);
  return active
    .filter((item) => item.status === "active" && item.reminder && !item.series.lapsed)
    .map((item) => {
      const { chargeDate, at } = nextReminder(item.series, now, today);
      return {
        notificationId: reminderNotificationId(item.id),
        subscriptionId: item.id,
        name: item.name,
        amount: money(item.chargeAmount.cents * item.chargesPerPeriod),
        chargeDate,
        at,
      };
    })
    .sort((a, b) => a.notificationId - b.notificationId);
}

/** Reschedules every reminder from the current data (after an import, a toggle, a cancel, and at start-up). */
export async function syncReminders(deps: SubscriptionActionDeps): Promise<readonly Reminder[]> {
  const overview = await deps.subscriptions.overview();
  const reminders = remindersFor([...overview.needsAttention, ...overview.active], deps.clock.now());
  await deps.reminders.replaceAll(reminders);
  return reminders;
}

/** Mark as cancelled, Ignore, or Restore (back to active); its reminder stops while it is not active. */
export async function setSubscriptionStatus(deps: SubscriptionActionDeps, id: string, status: SubscriptionStatus): Promise<void> {
  const current = (await deps.states.find(id)) ?? { id, ...DEFAULT_SUBSCRIPTION_STATE };
  await deps.states.save({ ...current, status });
  await syncReminders(deps);
}

/** The reminder toggle: asks for notification permission only when turning on, and saves nothing if it is refused. */
export async function setSubscriptionReminder(deps: SubscriptionActionDeps, id: string, on: boolean): Promise<ReminderChange> {
  if (on) {
    let permission: ReminderPermission = await deps.reminders.permission();
    if (permission === "unsupported") return "unsupported";
    if (permission === "prompt") permission = await deps.reminders.requestPermission();
    if (permission !== "granted") return "permission-denied";
  }
  const current = (await deps.states.find(id)) ?? { id, ...DEFAULT_SUBSCRIPTION_STATE };
  await deps.states.save({ ...current, reminder: on });
  await syncReminders(deps);
  return on ? "on" : "off";
}
