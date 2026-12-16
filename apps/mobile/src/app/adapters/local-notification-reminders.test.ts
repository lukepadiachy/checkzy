import type { Reminder } from "@checkzy/core";
import type { ActionPerformed, PermissionStatus } from "@capacitor/local-notifications";
import { describe, expect, it, vi } from "vitest";
import { createLocalNotificationReminders, REMINDER_CHANNEL_ID, reminderText, webReminders, type NotificationsApi } from "./local-notification-reminders";

// Invented sample data only.

const REMINDER: Reminder = {
  notificationId: 42,
  subscriptionId: "virgin active",
  name: "Virgin Active",
  amount: { cents: 68_900 },
  chargeDate: "2027-01-01",
  at: new Date(2026, 11, 30, 9),
};

function fakeApi(display: PermissionStatus["display"] = "granted", pending: number[] = []) {
  let onAction: ((action: ActionPerformed) => void) | null = null;
  const remove = vi.fn(() => Promise.resolve());
  const api = {
    checkPermissions: vi.fn(() => Promise.resolve({ display })),
    requestPermissions: vi.fn(() => Promise.resolve({ display: "granted" as const })),
    getPending: vi.fn(() => Promise.resolve({ notifications: pending.map((id) => ({ id, title: "", body: "" })) })),
    cancel: vi.fn(() => Promise.resolve()),
    schedule: vi.fn(() => Promise.resolve({ notifications: [] })),
    createChannel: vi.fn(() => Promise.resolve()),
    addListener: vi.fn((_event: string, listener: (action: ActionPerformed) => void) => {
      onAction = listener;
      return Promise.resolve({ remove });
    }),
  };
  const tap = (extra: unknown) => {
    onAction?.({ actionId: "tap", notification: { id: 42, title: "", body: "", extra } });
  };
  return { api, tap, remove, typed: api as unknown as NotificationsApi };
}

describe("local notification reminders", () => {
  it.each([
    ["granted", "granted"],
    ["denied", "denied"],
    ["prompt", "prompt"],
    ["prompt-with-rationale", "prompt"],
  ] as const)("maps Android's %s to %s", async (display, expected) => {
    expect(await createLocalNotificationReminders(fakeApi(display).typed).permission()).toBe(expected);
  });

  it("replaces every pending reminder with inexact ones on its own channel", async () => {
    const { api, typed } = fakeApi("granted", [7, 8]);
    await createLocalNotificationReminders(typed).replaceAll([REMINDER]);

    expect(api.cancel).toHaveBeenCalledWith({ notifications: [{ id: 7 }, { id: 8 }] });
    expect(api.createChannel).toHaveBeenCalledWith(expect.objectContaining({ id: REMINDER_CHANNEL_ID }));
    expect(api.schedule).toHaveBeenCalledWith({
      notifications: [
        expect.objectContaining({
          id: 42,
          title: "Virgin Active goes off in 2 days",
          body: "R689.00 expected on 1 Jan. Tap to check it.",
          channelId: REMINDER_CHANNEL_ID,
          schedule: { at: REMINDER.at, allowWhileIdle: true },
          isExactNotification: false,
          extra: { subscriptionId: "virgin active" },
        }),
      ],
    });
  });

  it("only cancels when there is nothing to schedule, or notifications are not allowed", async () => {
    const none = fakeApi("granted", [7]);
    await createLocalNotificationReminders(none.typed).replaceAll([]);
    expect(none.api.cancel).toHaveBeenCalled();
    expect(none.api.schedule).not.toHaveBeenCalled();

    const denied = fakeApi("denied");
    await createLocalNotificationReminders(denied.typed).replaceAll([REMINDER]);
    expect(denied.api.schedule).not.toHaveBeenCalled();
  });

  it("a tap passes the subscription id on; anything else is ignored; stop removes the listener", async () => {
    const { tap, remove, typed } = fakeApi();
    const opened: string[] = [];
    const stop = await createLocalNotificationReminders(typed).listenForOpens((id) => opened.push(id));
    tap({ subscriptionId: "dstv" });
    tap({ other: 1 });
    tap(undefined);
    expect(opened).toEqual(["dstv"]);
    stop();
    expect(remove).toHaveBeenCalled();
  });

  it("formats the text with Rand from @checkzy/ui", () => {
    expect(reminderText({ ...REMINDER, amount: { cents: 139_998 } }).body).toBe("R1 399.98 expected on 1 Jan. Tap to check it.");
  });

  it("the browser fallback does nothing and says unsupported", async () => {
    expect(await webReminders.permission()).toBe("unsupported");
    await expect(webReminders.replaceAll([REMINDER])).resolves.toBeUndefined();
    const stop = await webReminders.listenForOpens(() => undefined);
    expect(() => {
      stop();
    }).not.toThrow();
  });
});
