import type { DataEraser } from "../ports/data-eraser";
import type { ReminderScheduler } from "../ports/reminder-scheduler";

export interface DeleteAllDataDeps {
  readonly reminders: ReminderScheduler;
  readonly eraser: DataEraser;
}

/** "Delete everything": reminders first (a stale one would show a merchant name after the data is gone), then every file and key. */
export async function deleteAllData(deps: DeleteAllDataDeps): Promise<void> {
  await deps.reminders.replaceAll([]);
  await deps.eraser.eraseAll();
}
