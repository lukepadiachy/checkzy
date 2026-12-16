import type { Reminder, ReminderPermission, ReminderScheduler } from "@checkzy/core";
import { Capacitor } from "@capacitor/core";
import { LocalNotifications, type LocalNotificationsPlugin, type PermissionStatus } from "@capacitor/local-notifications";
import { formatDayMonth, formatRand } from "@checkzy/ui";

/** Its own Android channel, so the user can mute payment reminders without muting anything else. */
export const REMINDER_CHANNEL_ID = "payment-reminders";

/** The plugin calls this adapter uses; tests pass a fake. */
export type NotificationsApi = Pick<
  LocalNotificationsPlugin,
  "checkPermissions" | "requestPermissions" | "getPending" | "cancel" | "schedule" | "createChannel" | "addListener"
>;

function toPermission(status: PermissionStatus): ReminderPermission {
  switch (status.display) {
    case "granted":
      return "granted";
    case "denied":
      return "denied";
    // "prompt-with-rationale": Android still shows the prompt once more after a first "no".
    case "prompt":
    case "prompt-with-rationale":
      return "prompt";
    default: {
      const unhandled: never = status.display;
      throw new Error(`Unhandled permission state: ${String(unhandled)}`);
    }
  }
}

/** "Virgin Active goes off in 2 days" / "R689.00 expected on 1 Jan. Tap to check it." */
export function reminderText(reminder: Reminder): { title: string; body: string } {
  return {
    title: `${reminder.name} goes off in 2 days`,
    body: `${formatRand(reminder.amount.cents)} expected on ${formatDayMonth(reminder.chargeDate)}. Tap to check it.`,
  };
}

/** Android: inexact alarms (allowed while idle), so no exact-alarm permission is needed; a reminder may arrive a few minutes late. */
export function createLocalNotificationReminders(api: NotificationsApi): ReminderScheduler {
  let channelReady: Promise<void> | null = null;
  const ensureChannel = () => {
    channelReady ??= api
      .createChannel({ id: REMINDER_CHANNEL_ID, name: "Payment reminders", description: "Two days before a debit order or subscription", importance: 3 })
      .catch((error: unknown) => {
        channelReady = null;
        throw error;
      });
    return channelReady;
  };
  const permission = async () => toPermission(await api.checkPermissions());

  return {
    permission,

    async requestPermission() {
      return toPermission(await api.requestPermissions());
    },

    async replaceAll(reminders) {
      const { notifications } = await api.getPending();
      if (notifications.length > 0) await api.cancel({ notifications: notifications.map(({ id }) => ({ id })) });
      if (reminders.length === 0 || (await permission()) !== "granted") return;
      await ensureChannel();
      await api.schedule({
        notifications: reminders.map((reminder) => ({
          id: reminder.notificationId,
          ...reminderText(reminder),
          channelId: REMINDER_CHANNEL_ID,
          schedule: { at: reminder.at, allowWhileIdle: true },
          isExactNotification: false,
          autoCancel: true,
          extra: { subscriptionId: reminder.subscriptionId },
        })),
      });
    },

    async listenForOpens(onOpen) {
      const handle = await api.addListener("localNotificationActionPerformed", ({ notification }) => {
        const extra: unknown = notification.extra;
        if (typeof extra === "object" && extra !== null && "subscriptionId" in extra && typeof extra.subscriptionId === "string") {
          onOpen(extra.subscriptionId);
        }
      });
      return () => void handle.remove();
    },
  };
}

/** Browser (dev server): no notifications; the toggle explains reminders are phone-only. */
export const webReminders: ReminderScheduler = {
  permission: () => Promise.resolve("unsupported"),
  requestPermission: () => Promise.resolve("unsupported"),
  replaceAll: () => Promise.resolve(),
  listenForOpens: () => Promise.resolve(() => undefined),
};

export function createReminderScheduler(): ReminderScheduler {
  return Capacitor.isNativePlatform() ? createLocalNotificationReminders(LocalNotifications) : webReminders;
}
