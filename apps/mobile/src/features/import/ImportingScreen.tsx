import type { ImportStep } from "@checkzy/core";
import { Button, Card, PhoneIcon, ProgressSteps, StatementIcon, type Step } from "@checkzy/ui";
import { formatFileSize } from "./format";
import type { FileInfo, ProgressView } from "./import-session";

const STEPS: readonly { id: ImportStep; label: string }[] = [
  { id: "reading", label: "Reading statement" },
  { id: "finding", label: "Finding transactions" },
  { id: "categorising", label: "Categorising" },
  { id: "subscriptions", label: "Checking for subscriptions" },
];

function pages(count: number | null): string {
  return count === null ? "" : `${String(count)} ${count === 1 ? "page" : "pages"}`;
}

function detail(step: ImportStep, progress: ProgressView, status: Step["status"]): string {
  if (status === "upcoming") return "Up next";
  switch (step) {
    case "reading":
      if (status === "current") return progress.pageCount === null ? "Opening the PDF" : pages(progress.pageCount);
      return `${pages(progress.pageCount)} · ${progress.bankName ?? ""} layout found`;
    case "finding":
      return progress.found === null ? "Looking through the pages" : `${String(progress.found)} found`;
    case "categorising":
      return `${String(progress.categorised)} of ${String(progress.found ?? 0)}`;
    case "subscriptions": {
      const found = progress.recurringFound === null ? "Looking for debit orders" : `${String(progress.recurringFound)} found`;
      if (status !== "current") return found;
      return progress.saving ? `${found} · saving your transactions` : found;
    }
    default: {
      const unhandled: never = step;
      throw new Error(`Unhandled step: ${String(unhandled)}`);
    }
  }
}

function toSteps(progress: ProgressView): Step[] {
  const currentIndex = STEPS.findIndex((step) => step.id === progress.step);
  return STEPS.map(({ id, label }, index) => {
    const status = index < currentIndex ? "done" : index === currentIndex ? "current" : "upcoming";
    return { id, label, status, detail: detail(id, progress, status) };
  });
}

/** 06 Importing: the four steps, a progress bar and Cancel (saves nothing; disabled once saving starts). */
export function ImportingScreen({ file, progress, onCancel }: { file: FileInfo; progress: ProgressView; onCancel: () => void }) {
  const current = STEPS.find((step) => step.id === progress.step)?.label ?? "";
  return (
    <div className="flex flex-1 flex-col gap-4 px-4 pt-16">
      <div className="flex flex-col gap-2.5 px-2">
        <h1 className="font-display text-title font-bold">Checking your statement…</h1>
        <p className="flex items-center gap-2 text-meta text-muted">
          <StatementIcon aria-hidden="true" className="size-4 shrink-0" />
          <span className="min-w-0 break-all">
            {file.name} · {formatFileSize(file.sizeBytes)}
          </span>
        </p>
      </div>

      <Card className="mt-3 flex flex-col gap-5 p-5">
        <div className="flex flex-col gap-2">
          <div className="flex justify-between text-meta font-semibold">
            <span>{current}</span>
            <span className="font-display font-bold tabular-nums">{progress.percent}%</span>
          </div>
          <div
            role="progressbar"
            aria-label="Import progress"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={progress.percent}
            className="h-2.5 overflow-hidden rounded-full bg-primary-soft"
          >
            <div className="h-full rounded-full bg-primary transition-[width]" style={{ width: `${String(progress.percent)}%` }} />
          </div>
        </div>
        <ProgressSteps steps={toSteps(progress)} />
      </Card>

      <div className="flex items-start gap-3 rounded-control bg-primary-soft p-4">
        <PhoneIcon aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-primary" />
        <p className="text-meta text-text">
          <strong className="font-bold">Processing on your phone.</strong> You can switch off mobile data. Checkzy doesn't need it.
        </p>
      </div>

      <div className="mt-auto px-2 pb-8">
        <Button variant="secondary" onClick={onCancel} disabled={progress.saving}>
          Cancel
        </Button>
      </div>
    </div>
  );
}
