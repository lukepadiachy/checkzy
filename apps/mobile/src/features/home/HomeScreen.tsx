import { Button, Card, formatCycleRange, ListIcon, LockIcon, UploadIcon } from "@checkzy/ui";
import { useQuery } from "@tanstack/react-query";
import { Link, useNavigate } from "@tanstack/react-router";
import { useAppSettings, useCycle } from "../../app/app-settings";
import { useContainer } from "../../app/container-context";
import { countTransactions } from "../import/format";
import { IMPORT_PATH } from "../import/statement-picker";
import { transactionKeys } from "../transactions/queries";

function useTransactionCount() {
  const { transactions } = useContainer();
  return useQuery({ queryKey: [...transactionKeys.all, "count"], queryFn: () => transactions.count() });
}

/** 10 Home, empty state, until the first import. The dashboard (09 Home) arrives in CHE-7. */
export function HomeScreen() {
  const settings = useAppSettings();
  const cycle = useCycle(settings.data?.payday ?? null);
  const count = useTransactionCount();
  const navigate = useNavigate();
  const openImport = () => {
    void navigate({ to: IMPORT_PATH });
  };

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
      {count.isPending ? null : count.isSuccess && count.data > 0 ? (
        <Imported count={count.data} onImport={openImport} />
      ) : (
        <Empty onImport={openImport} />
      )}
    </div>
  );
}

function Empty({ onImport }: { onImport: () => void }) {
  return (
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
      <Button fullWidth={false} onClick={onImport} className="mt-2 px-8">
        <UploadIcon aria-hidden="true" className="size-5" />
        Import statement
      </Button>
      <p className="flex items-center gap-1.5 text-meta text-muted">
        <LockIcon aria-hidden="true" className="size-3.5" />
        Takes about 10 seconds. Stays on your phone.
      </p>
    </section>
  );
}

/** Interim until the CHE-7 dashboard: what is imported, and the way to more. */
function Imported({ count, onImport }: { count: number; onImport: () => void }) {
  return (
    <section aria-labelledby="home-imported-title" className="flex flex-col gap-3 px-4">
      <h1 id="home-imported-title" className="sr-only">
        Home
      </h1>
      <Card className="flex flex-col items-start gap-3 p-4">
        <ListIcon aria-hidden="true" className="size-6 text-primary" />
        <p className="text-heading font-bold">{countTransactions(count)} on your phone</p>
        <p className="text-body text-muted">Your spending dashboard is coming in the next update.</p>
        <Link
          to="/transactions"
          className="inline-flex min-h-12 items-center font-semibold text-primary focus-visible:outline-2 focus-visible:outline-primary"
        >
          See transactions
        </Link>
      </Card>
      <Button variant="secondary" onClick={onImport}>
        <UploadIcon aria-hidden="true" className="size-5" />
        Import another statement
      </Button>
    </section>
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
