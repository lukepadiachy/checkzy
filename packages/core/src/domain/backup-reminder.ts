import { daysBetween, localIsoDate } from "./calendar";

/** Settings says "We'll nudge you after 30 days". */
export const BACKUP_NUDGE_DAYS = 30;

export interface BackupStatusInput {
  /** ISO date-time of the last backup saved on this phone (or restored from); null if never. */
  readonly lastBackupAt: string | null;
  /** ISO date-time of the earliest statement import still on the phone; null if none. */
  readonly firstImportAt: string | null;
  /** Whether there is anything to lose (any transaction). */
  readonly hasData: boolean;
  readonly now: Date;
}

export interface BackupStatus {
  /** Whole calendar days since the last backup (0 = today), by the phone's own calendar; null if never. */
  readonly daysSinceBackup: number | null;
  /** Show the gentle reminder. */
  readonly nudge: boolean;
}

function daysSince(at: string, now: Date): number {
  return Math.max(0, daysBetween(localIsoDate(new Date(at)), localIsoDate(now)));
}

/** Nudge after more than 30 days without a backup; never backed up counts from the first import still on the phone. */
export function backupStatus({ lastBackupAt, firstImportAt, hasData, now }: BackupStatusInput): BackupStatus {
  const daysSinceBackup = lastBackupAt === null ? null : daysSince(lastBackupAt, now);
  if (!hasData) return { daysSinceBackup, nudge: false };
  if (daysSinceBackup !== null) return { daysSinceBackup, nudge: daysSinceBackup > BACKUP_NUDGE_DAYS };
  const unprotectedDays = firstImportAt === null ? 0 : daysSince(firstImportAt, now);
  return { daysSinceBackup, nudge: unprotectedDays > BACKUP_NUDGE_DAYS };
}
