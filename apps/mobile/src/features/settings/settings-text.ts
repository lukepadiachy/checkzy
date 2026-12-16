import { MAX_PASSPHRASE_LENGTH, MIN_PASSPHRASE_LENGTH, type BackupErrorCode, type BackupStatus, type PassphraseProblem } from "@checkzy/core";

/** "Last backup: today" / "yesterday" / "12 days ago" / "Not backed up yet". */
export function lastBackupText(status: BackupStatus): string {
  const days = status.daysSinceBackup;
  if (days === null) return "Not backed up yet";
  if (days === 0) return "Last backup: today";
  if (days === 1) return "Last backup: yesterday";
  return `Last backup: ${days.toLocaleString("en-ZA")} days ago`;
}

/** The rule as the form states it, before anything is typed. */
export const PASSPHRASE_RULE = `At least ${String(MIN_PASSPHRASE_LENGTH)} characters. A few random words work well.`;

export function passphraseProblemText(problem: PassphraseProblem): string {
  switch (problem) {
    case "too-short":
      return `Use at least ${String(MIN_PASSPHRASE_LENGTH)} characters.`;
    case "too-long":
      return `Use ${MAX_PASSPHRASE_LENGTH.toLocaleString("en-ZA")} characters or fewer.`;
    case "one-character":
      return "Use more than one character, repeated.";
    case "mismatch":
      return "The two passphrases don't match.";
    default: {
      const unhandled: never = problem;
      throw new Error(`Unhandled passphrase problem: ${String(unhandled)}`);
    }
  }
}

/** What a failed restore says; every one of them changed nothing. */
export function restoreErrorText(code: BackupErrorCode | null): string {
  switch (code) {
    case "wrong-passphrase":
      return "That passphrase is wrong. Nothing was changed.";
    case "not-a-backup":
      return "This file isn't a Checkzy backup. Nothing was changed.";
    case "damaged":
      return "This backup file is damaged. Try another copy. Nothing was changed.";
    case "newer-version":
      return "This backup is from a newer version of Checkzy. Update the app, then try again.";
    case "weak-passphrase":
    case null:
      return "Couldn't restore the backup. Nothing was changed.";
    default: {
      const unhandled: never = code;
      throw new Error(`Unhandled backup error: ${String(unhandled)}`);
    }
  }
}

function plural(count: number, one: string, many: string): string {
  return `${count.toLocaleString("en-ZA")} ${count === 1 ? one : many}`;
}

/** 19 Delete all data: "This removes 612 transactions, 1 imported statement, your categories and settings from this phone." */
export function deleteAllSummary(counts: { transactions: number; statements: number }): string {
  return `This removes ${plural(counts.transactions, "transaction", "transactions")}, ${plural(counts.statements, "imported statement", "imported statements")}, your categories and settings from this phone. It can't be undone, because we don't have a copy.`;
}
