import type { RecurringSummary } from "@checkzy/core";

const KB = 1024;
const MB = KB * 1024;

/** "412 KB" or "1.4 MB", as 06 Importing shows the file. */
export function formatFileSize(bytes: number): string {
  if (bytes < MB) return `${String(Math.max(1, Math.round(bytes / KB)))} KB`;
  return `${(bytes / MB).toFixed(1)} MB`;
}

/** Whole percent, rounded down so 99.6% never reads as 100%. */
export function formatPercent(part: number, whole: number): string {
  return `${String(whole === 0 ? 0 : Math.floor((part / whole) * 100))}%`;
}

/** "1 transaction" / "612 transactions". */
export function countTransactions(count: number): string {
  return `${count.toLocaleString("en-ZA")} ${count === 1 ? "transaction" : "transactions"}`;
}

/** "1 went up, and 1 looks like a duplicate." (empty parts left out). */
export function recurringNews(summary: RecurringSummary): string {
  const parts = [
    summary.wentUp > 0 ? `${String(summary.wentUp)} went up` : null,
    summary.possibleDuplicates > 0
      ? `${String(summary.possibleDuplicates)} ${summary.possibleDuplicates === 1 ? "looks like a duplicate" : "look like duplicates"}`
      : null,
    summary.newCount > 0 ? `${String(summary.newCount)} ${summary.newCount === 1 ? "is" : "are"} new` : null,
  ].filter((part) => part !== null);
  if (parts.length === 0) return "";
  const last = parts.pop() ?? "";
  return ` ${parts.length > 0 ? `${parts.join(", ")}, and ${last}` : last}.`;
}
