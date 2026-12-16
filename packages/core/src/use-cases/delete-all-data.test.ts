import { describe, expect, it } from "vitest";
import type { Reminder, ReminderScheduler } from "../ports/reminder-scheduler";
import { deleteAllData } from "./delete-all-data";

describe("deleteAllData", () => {
  it("cancels every reminder before erasing", async () => {
    const steps: string[] = [];
    const reminders: ReminderScheduler = {
      permission: () => Promise.resolve("granted"),
      requestPermission: () => Promise.resolve("granted"),
      replaceAll: (pending: readonly Reminder[]) => {
        steps.push(`reminders:${String(pending.length)}`);
        return Promise.resolve();
      },
      listenForOpens: () => Promise.resolve(() => undefined),
    };
    await deleteAllData({ reminders, eraser: { eraseAll: () => Promise.resolve(void steps.push("erase")) } });
    expect(steps).toEqual(["reminders:0", "erase"]);
  });

  it("does not erase when reminders could not be cancelled", async () => {
    const steps: string[] = [];
    const reminders: ReminderScheduler = {
      permission: () => Promise.resolve("granted"),
      requestPermission: () => Promise.resolve("granted"),
      replaceAll: () => Promise.reject(new Error("plugin down")),
      listenForOpens: () => Promise.resolve(() => undefined),
    };
    await expect(deleteAllData({ reminders, eraser: { eraseAll: () => Promise.resolve(void steps.push("erase")) } })).rejects.toThrow("plugin down");
    expect(steps).toEqual([]);
  });
});
