import type { Money } from "../domain/money";
import type { IsoDate } from "../domain/transaction";

/** Notification permission as the reminder toggle needs it; "unsupported" in the browser. */
export type ReminderPermission = "granted" | "prompt" | "denied" | "unsupported";

/** One scheduled "charge in 2 days" notification. */
export interface Reminder {
  /** Stable per subscription (reminderNotificationId). */
  readonly notificationId: number;
  readonly subscriptionId: string;
  readonly name: string;
  /** Expected charge for the period, positive cents. */
  readonly amount: Money;
  readonly chargeDate: IsoDate;
  readonly at: Date;
}

/** Local notifications (Android); the browser adapter does nothing. */
export interface ReminderScheduler {
  permission(): Promise<ReminderPermission>;
  /** Shows the system prompt when Android still allows it; otherwise returns the current state. */
  requestPermission(): Promise<ReminderPermission>;
  /** Cancels every pending Checkzy reminder and schedules exactly these. */
  replaceAll(reminders: readonly Reminder[]): Promise<void>;
  /** Calls back with the subscription id when a reminder is tapped (cold start included). Resolves to a stop function. */
  listenForOpens(onOpen: (subscriptionId: string) => void): Promise<() => void>;
}
