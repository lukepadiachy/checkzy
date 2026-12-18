import { localIsoDate, type Statement } from "@checkzy/core";
import { Button, Card, CheckIcon, formatDateRange, formatDayMonth, StatementIcon, WarningIcon } from "@checkzy/ui";
import type { ReactNode } from "react";
import { BANK_NAMES, COMING_SOON_BANKS } from "./banks";
import { FlowHeader } from "./FlowHeader";
import type { ProblemReason } from "./import-session";

type Props = {
  reason: ProblemReason;
  existing: Statement | null;
  onChooseAnother: () => void;
  onGoHome: () => void;
  onBack: () => void;
};

type Copy = { title: string; body: ReactNode; tone: "primary" | "amber"; icon: ReactNode };

function alreadyImportedText(existing: Statement | null): string {
  if (existing === null) return "Every transaction in this file is already in Checkzy. Nothing new in this file.";
  const bank = BANK_NAMES[existing.bankId] ?? existing.bankId;
  const imported = formatDayMonth(localIsoDate(new Date(existing.importedAt)));
  return `${bank} · ${formatDateRange(existing.periodStart, existing.periodEnd)} was imported on ${imported}. Nothing new in this file.`;
}

function copyFor(reason: ProblemReason, existing: Statement | null): Copy {
  const fileIcon = <StatementIcon className="size-7" />;
  const warning = <WarningIcon className="size-7" />;
  switch (reason) {
    case "unsupported":
      return {
        title: "We can't read this file yet",
        body: "Checkzy reads Capitec and FNB bank account statements (PDF) for now. This looks like another bank's statement, a credit card statement or a scanned image.",
        tone: "amber",
        icon: fileIcon,
      };
    case "duplicate":
      return { title: "You've already imported this one", body: alreadyImportedText(existing), tone: "primary", icon: <CheckIcon className="size-7" /> };
    case "totals-mismatch":
      return {
        title: "This statement didn't add up",
        body: "We read it, but the totals didn't match the statement's own, so nothing was saved. Download it again from your bank's app and try once more.",
        tone: "amber",
        icon: warning,
      };
    case "too-large":
      return { title: "This file is too big", body: "Statements are much smaller than this. Choose the PDF from your bank's app.", tone: "amber", icon: fileIcon };
    case "unreadable":
      return { title: "We couldn't read this PDF", body: "The file may be damaged or incomplete. Download it again and try once more.", tone: "amber", icon: fileIcon };
    case "failed":
      return { title: "Something went wrong", body: "Nothing was saved. Try importing the statement again.", tone: "amber", icon: warning };
    default: {
      const unhandled: never = reason;
      throw new Error(`Unhandled problem: ${String(unhandled)}`);
    }
  }
}

/** 08 Errors: can't read, already imported, totals don't add up, and the rarer failures. */
export function ImportProblemScreen({ reason, existing, onChooseAnother, onGoHome, onBack }: Props) {
  const copy = copyFor(reason, existing);
  const duplicate = reason === "duplicate";
  return (
    <div className="flex flex-1 flex-col">
      <FlowHeader onBack={onBack} />
      <div role="alert" className="flex flex-col gap-3.5 px-6 pt-6">
        <span
          aria-hidden="true"
          className={`inline-flex size-16 items-center justify-center rounded-tile ${copy.tone === "primary" ? "bg-primary-soft text-primary" : "bg-amber-soft text-on-amber-soft"}`}
        >
          {copy.icon}
        </span>
        <h1 className="font-display text-title font-bold">{copy.title}</h1>
        <p className="text-body text-muted">{copy.body}</p>
        {reason === "unsupported" && (
          <Card className="mt-1 px-4 py-3.5 text-meta text-muted">
            {COMING_SOON_BANKS.slice(0, -1).join(", ")} and {COMING_SOON_BANKS.at(-1)} are coming soon.
          </Card>
        )}
      </div>
      <div className="mt-auto flex flex-col gap-3 px-6 pt-8 pb-8">
        {duplicate ? (
          <>
            <Button onClick={onGoHome}>Go to Home</Button>
            <Button variant="text" onClick={onChooseAnother}>
              Choose a different file
            </Button>
          </>
        ) : (
          <Button onClick={onChooseAnother}>Choose a different file</Button>
        )}
      </div>
    </div>
  );
}
