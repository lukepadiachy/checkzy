import { cycleFor, type CycleSummary, type PaydayRule } from "@checkzy/core";
import { Button, Card, formatCycleRange, LockIcon, UploadIcon } from "@checkzy/ui";
import { useNavigate } from "@tanstack/react-router";
import { useAppSettings } from "../../app/app-settings";
import { useToday } from "../../app/today";
import { IMPORT_PATH } from "../import/statement-picker";
import { BankFeesCard } from "./BankFeesCard";
import { useHomeSummary } from "./queries";
import { RecurringCallout } from "./RecurringCallout";
import { SafeToSpendCard } from "./SafeToSpendCard";
import { StaleStatementHint } from "./StaleStatementHint";
import { TopMerchantsCard } from "./TopMerchantsCard";
import { WhereItWentCard } from "./WhereItWentCard";

/** 09 Home (the payday-cycle dashboard), or 10 Home empty until the first import. */
export function HomeScreen() {
  const settings = useAppSettings();
  const payday = settings.data?.payday ?? null;
  const navigate = useNavigate();
  const openImport = () => {
    void navigate({ to: IMPORT_PATH });
  };
  // Onboarding always saves a payday before Home (router gate), so null only shows while settings load.
  if (payday === null) return <Loading />;
  return <Dashboard payday={payday} onImport={openImport} />;
}

function Dashboard({ payday, onImport }: { payday: PaydayRule; onImport: () => void }) {
  const today = useToday();
  const query = useHomeSummary(payday, today);
  const cycle = cycleFor(payday, today);

  return (
    <div className="flex flex-1 flex-col">
      <header className="flex items-start justify-between gap-3 px-4 pt-4 pb-3">
        <div className="flex flex-col gap-0.5">
          <p className="text-meta text-muted">Hey there</p>
          <p className="font-display text-title font-bold">
            <span className="sr-only">Your cycle: </span>
            {formatCycleRange(cycle.start, cycle.end)}
          </p>
        </div>
        {query.data?.kind === "ready" && (
          <button
            type="button"
            onClick={onImport}
            aria-label="Import statement"
            className="inline-flex size-12 shrink-0 items-center justify-center rounded-full bg-primary text-on-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            <UploadIcon aria-hidden="true" className="size-5" />
          </button>
        )}
      </header>
      {query.isPending ? (
        <Loading />
      ) : query.isError ? (
        <LoadError onRetry={() => void query.refetch()} />
      ) : query.data.kind === "empty" ? (
        <Empty onImport={onImport} />
      ) : (
        <Populated summary={query.data.summary} onImport={onImport} />
      )}
    </div>
  );
}

function Populated({ summary, onImport }: { summary: CycleSummary; onImport: () => void }) {
  return (
    <div className="flex flex-col gap-3 px-4">
      <h1 className="sr-only">Home</h1>
      {/* Above the hero: it says how far to trust the numbers below. */}
      {summary.staleStatementEnd !== null && (
        <StaleStatementHint end={summary.staleStatementEnd} today={summary.today} onImport={onImport} />
      )}
      <SafeToSpendCard summary={summary} />
      {summary.recurring !== null && <RecurringCallout summary={summary.recurring} />}
      <WhereItWentCard breakdown={summary.breakdown} />
      <TopMerchantsCard merchants={summary.merchants} />
      <BankFeesCard fees={summary.fees} />
    </div>
  );
}

function Loading() {
  return (
    <div role="status" className="flex flex-col gap-3 px-4" aria-label="Loading your cycle">
      <div aria-hidden="true" className="h-44 animate-pulse rounded-card bg-line motion-reduce:animate-none" />
      <div aria-hidden="true" className="h-64 animate-pulse rounded-card bg-line motion-reduce:animate-none" />
    </div>
  );
}

function LoadError({ onRetry }: { onRetry: () => void }) {
  return (
    <div className="px-4">
      <Card tone="callout" role="alert" className="flex flex-col items-start gap-3 p-4">
        <p className="text-heading font-bold">Could not work out your cycle</p>
        <p className="text-body">Your transactions are still safe on your phone. Try again.</p>
        <Button variant="secondary" fullWidth={false} onClick={onRetry}>
          Try again
        </Button>
      </Card>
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
        Import a Capitec or FNB statement and Checkzy will show where your money went, and what's quietly draining it.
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
