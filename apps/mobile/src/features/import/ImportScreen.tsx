import { localIsoDate, type Statement } from "@checkzy/core";
import {
  Button,
  Card,
  CheckIcon,
  formatDateRange,
  formatDayMonth,
  LockIcon,
  StatementIcon,
  UploadIcon,
} from "@checkzy/ui";
import { BANK_NAMES, COMING_SOON_BANKS } from "./banks";
import { FlowHeader } from "./FlowHeader";
import { countTransactions } from "./format";
import { useImportedStatements } from "./queries";

/** 05 Import: choose a PDF, see which banks work, and what is already imported. */
export function ImportScreen({ onBack, onBrowse }: { onBack: () => void; onBrowse: () => void }) {
  return (
    <div className="flex flex-1 flex-col">
      <FlowHeader onBack={onBack} backLabel="Back to Home" asHeading />
      <div className="flex flex-col gap-5 px-4">
        <section
          aria-labelledby="choose-pdf"
          className="flex flex-col items-center gap-3 rounded-card border-2 border-dashed border-primary/40 bg-surface px-5 py-8 text-center"
        >
          <span aria-hidden="true" className="inline-flex size-16 items-center justify-center rounded-tile bg-primary-soft">
            <UploadIcon className="size-7 text-primary" />
          </span>
          <h2 id="choose-pdf" className="font-display text-heading font-bold">
            Choose a statement PDF
          </h2>
          <p className="text-meta text-muted">From Downloads, or share it straight from your bank's app</p>
          <Button fullWidth={false} onClick={onBrowse} className="mt-1 px-6">
            Browse files
          </Button>
        </section>

        <section aria-labelledby="supported-banks" className="flex flex-col gap-2">
          <h2 id="supported-banks" className="px-1 text-meta font-bold tracking-wide text-muted uppercase">
            Supported banks
          </h2>
          <Card className="flex flex-col px-4 py-2">
            {Object.values(BANK_NAMES).map((bank) => (
              <div key={bank} className="flex min-h-12 items-center justify-between border-b border-line">
                <span className="text-body font-bold">{bank}</span>
                <span className="inline-flex items-center gap-1 rounded-full bg-primary-soft px-2.5 py-1 text-caption font-bold text-primary">
                  <CheckIcon aria-hidden="true" className="size-3.5" />
                  Supported
                </span>
              </div>
            ))}
            <ul aria-label="Coming soon" className="flex flex-wrap gap-2 py-3">
              {COMING_SOON_BANKS.map((bank) => (
                <li key={bank} className="rounded-full bg-line px-3 py-1.5 text-meta font-semibold text-muted">
                  {bank}
                </li>
              ))}
            </ul>
            <p className="pb-2 text-caption text-muted">These banks are coming soon.</p>
          </Card>
        </section>

        <AlreadyImported />
      </div>
      <p className="mt-auto flex items-center justify-center gap-2 px-4 pt-8 pb-6 text-meta text-muted">
        <LockIcon aria-hidden="true" className="size-4" />
        Read on your phone. Nothing is uploaded.
      </p>
    </div>
  );
}

function AlreadyImported() {
  const statements = useImportedStatements();
  if (!statements.isSuccess || statements.data.length === 0) return null;
  return (
    <section aria-labelledby="already-imported" className="flex flex-col gap-2">
      <h2 id="already-imported" className="px-1 text-meta font-bold tracking-wide text-muted uppercase">
        Already imported
      </h2>
      <ul className="flex flex-col gap-2">
        {statements.data.map((statement) => (
          <li key={statement.id}>
            <ImportedStatement statement={statement} />
          </li>
        ))}
      </ul>
    </section>
  );
}

function ImportedStatement({ statement }: { statement: Statement }) {
  return (
    <Card className="flex items-center gap-3 px-4 py-3.5">
      <StatementIcon aria-hidden="true" className="size-5 shrink-0 text-muted" />
      <div className="flex min-w-0 flex-col">
        <span className="text-body font-semibold">
          {BANK_NAMES[statement.bankId] ?? statement.bankId} · {formatDateRange(statement.periodStart, statement.periodEnd)}
        </span>
        <span className="text-meta text-muted">
          {countTransactions(statement.transactionCount)} · imported {formatDayMonth(localIsoDate(new Date(statement.importedAt)))}
        </span>
      </div>
    </Card>
  );
}
