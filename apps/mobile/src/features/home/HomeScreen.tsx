import { Button, formatCycleRange, LockIcon, UploadIcon } from "@checkzy/ui";
import { useAppSettings, useCycle } from "../../app/app-settings";
import { useHasReceivedStatement, useImportStatement, useStatementPicker } from "../import/statement-picker";

/**
 * 10 Home, empty state: before the first import. The dashboard (09 Home) arrives in CHE-7;
 * reading the picked statement arrives in CHE-6.
 */
export function HomeScreen() {
  const settings = useAppSettings();
  const cycle = useCycle(settings.data?.payday ?? null);
  const importStatement = useImportStatement();
  const received = useHasReceivedStatement();
  const picker = useStatementPicker((file) => {
    importStatement.mutate(file);
  });

  return (
    <div className="flex flex-1 flex-col">
      <header className="flex flex-col gap-0.5 px-4 pt-4 pb-3">
        <p className="text-meta text-muted">Hey there</p>
        {cycle !== null && (
          <p className="font-display text-title font-bold">
            <span className="sr-only">Your cycle: </span>
            {formatCycleRange(cycle.start, cycle.end)}
          </p>
        )}
      </header>

      <section
        aria-labelledby="home-empty-title"
        className="flex flex-1 flex-col items-center justify-center gap-4 px-6 py-8 text-center"
      >
        <EmptyIllustration />
        <h1 id="home-empty-title" className="font-display text-title font-bold">
          Nothing to check yet
        </h1>
        <p className="text-body text-muted">
          Import a Capitec statement and Checkzy will show where your money went, and what's quietly draining it.
        </p>
        {picker.input}
        <Button fullWidth={false} disabled={importStatement.isPending} onClick={picker.open} className="mt-2 px-8">
          <UploadIcon aria-hidden="true" className="size-5" />
          Import statement
        </Button>
        <p className="flex items-center gap-1.5 text-meta text-muted">
          <LockIcon aria-hidden="true" className="size-3.5" />
          Takes about 10 seconds. Stays on your phone.
        </p>
        <div role="status" className="text-meta text-muted">
          {importStatement.isError && <span className="text-danger">Couldn't open that file. Try again.</span>}
          {/* Stub until CHE-6: the file reached the importer, which does not read it yet. */}
          {received && !importStatement.isError && "Got your statement. Reading it arrives in the next update."}
        </div>
      </section>
    </div>
  );
}

/** A statement under a magnifying glass with the amber tick (decorative). */
function EmptyIllustration() {
  return (
    <span aria-hidden="true" className="inline-flex size-40 items-center justify-center rounded-full bg-primary-soft">
      <svg viewBox="0 0 120 120" fill="none" className="size-28">
        <rect x="22" y="14" width="56" height="74" rx="6" className="fill-surface stroke-line" strokeWidth="3" />
        <path d="M34 32h32M34 44h32M34 56h20" className="stroke-line" strokeWidth="5" strokeLinecap="round" />
        <circle cx="72" cy="72" r="20" className="fill-surface stroke-primary" strokeWidth="7" />
        <path
          d="M63 72.5l6 6 11-12"
          stroke="var(--ck-amber)"
          strokeWidth="6"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path d="M87 87l14 14" className="stroke-primary" strokeWidth="8" strokeLinecap="round" />
      </svg>
    </span>
  );
}
