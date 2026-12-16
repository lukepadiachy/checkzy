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
