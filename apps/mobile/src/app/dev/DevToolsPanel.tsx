import { DEFAULT_PAYDAY_RULE } from "@checkzy/core";
import { Button, Card } from "@checkzy/ui";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { useAppSettings } from "../app-settings";
import { useContainer } from "../container-context";
import { perfEntries } from "../perf-log";
import { formatTiming, runQueryTimings, type QueryTiming } from "./query-timings";
import {
  DEV_SETTING_KEYS,
  loadFiveYearHistory,
  loadHomeSample,
  loadLongList,
  loadReadableSample,
  loadTransactionsSample,
} from "./seed";

const LOG_PREFIX = "[checkzy-perf]";

/** Timings recorded while the app ran (perf-log.ts), oldest first. */
function PerfEntries() {
  const entries = perfEntries();
  if (entries.length === 0) return null;
  return (
    <ul aria-label="Recorded timings" className="flex flex-col gap-1 text-caption">
      {entries.map((entry, index) => (
        <li key={`${entry.name}-${String(index)}`}>
          {entry.name}: <span className="tabular-nums">{entry.ms.toFixed(1)} ms</span>
        </li>
      ))}
    </ul>
  );
}

/**
 * Developer tools (CHE-4), shown on Settings only when flags.devTools is on: load fake data
 * and time the Home and Transactions queries. Not part of release builds.
 */
export function DevToolsPanel() {
  const container = useContainer();
  const queryClient = useQueryClient();
  const [busy, setBusy] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [timings, setTimings] = useState<readonly QueryTiming[]>([]);
  const payday = useAppSettings().data?.payday ?? null;

  const status = useQuery({
    queryKey: ["dev-tools", "status"],
    queryFn: async () => ({
      transactions: await container.transactions.count(),
      categories: (await container.categories.list()).length,
      dataset: await container.settings.get(DEV_SETTING_KEYS.dataset),
      seededAt: await container.settings.get(DEV_SETTING_KEYS.seededAt),
    }),
  });

  async function act(label: string, action: () => Promise<string>) {
    setBusy(label);
    setMessage(null);
    try {
      const done = await action();
      setMessage(done);
      console.info(`${LOG_PREFIX} ${done}`);
    } catch (error: unknown) {
      setMessage(`${label} failed: ${error instanceof Error ? error.message : String(error)}`);
      console.error(`${LOG_PREFIX} ${label} failed`, error);
    } finally {
      setBusy(null);
      await queryClient.invalidateQueries();
    }
  }

  const loadReadable = () =>
    act("Load sample rows", async () => {
      const count = await loadReadableSample(container, container.clock);
      return `Loaded ${count} sample rows`;
    });

  const loadHistory = () =>
    act("Load 5 years", async () => {
      const started = performance.now();
      const count = await loadFiveYearHistory(container, container.clock, (saved, total) => {
        setMessage(`Saving ${saved.toLocaleString("en-ZA")} of ${total.toLocaleString("en-ZA")}…`);
      });
      return `Loaded ${count} rows (5 years) in ${(performance.now() - started).toFixed(0)} ms`;
    });

  const loadHome = (overBudget: boolean) =>
    act(overBudget ? "Load Home over budget" : "Load Home sample", async () => {
      const count = await loadHomeSample(container, container.clock, payday ?? DEFAULT_PAYDAY_RULE, overBudget);
      return `Loaded ${count} Home sample rows${overBudget ? " (over budget)" : ""}`;
    });

  const loadTransactions = () =>
    act("Load Transactions sample", async () => {
      const count = await loadTransactionsSample(container, container.clock);
      return `Loaded ${count} Transactions sample rows`;
    });

  const loadFiveThousand = () =>
    act("Load 5 000 rows", async () => {
      const count = await loadLongList(container, container.clock);
      return `Loaded ${count} rows`;
    });

  const timeQueries = () =>
    act("Time queries", async () => {
      const results = await runQueryTimings(container.transactions, container.clock.now());
      setTimings(results);
      for (const result of results) console.info(`${LOG_PREFIX} ${formatTiming(result)}`);
      const slowest = Math.max(...results.map((result) => result.firstMs));
      return `Timed ${results.length} queries; slowest first run ${slowest.toFixed(1)} ms`;
    });

  return (
    <Card aria-labelledby="dev-tools-title" role="region" className="flex flex-col gap-3 p-4">
      <h2 id="dev-tools-title" className="text-heading font-bold">
        Developer tools
      </h2>
      <p className="text-meta text-muted">Test builds only. Sample data is fake.</p>
      <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-meta">
        <dt className="text-muted">Transactions</dt>
        <dd>{status.data?.transactions.toLocaleString("en-ZA") ?? "…"}</dd>
        <dt className="text-muted">Categories</dt>
        <dd>{status.data?.categories ?? "…"}</dd>
        <dt className="text-muted">Sample data</dt>
        <dd>{status.data ? (status.data.dataset ?? "none") : "…"}</dd>
        <dt className="text-muted">Loaded at</dt>
        <dd className="break-all">{status.data ? (status.data.seededAt ?? "never") : "…"}</dd>
      </dl>
      {status.isError ? (
        <p role="alert" className="text-meta text-danger">
          Database error: {status.error.message}
        </p>
      ) : null}
      <Button variant="secondary" disabled={busy !== null} onClick={() => void loadReadable()}>
        Load sample rows
      </Button>
      <Button variant="secondary" disabled={busy !== null} onClick={() => void loadHistory()}>
        Load 5 years (25,000 rows)
      </Button>
      <Button variant="secondary" disabled={busy !== null} onClick={() => void loadHome(false)}>
        Load Home sample
      </Button>
      <Button variant="secondary" disabled={busy !== null} onClick={() => void loadHome(true)}>
        Load Home sample (over budget)
      </Button>
      <Button variant="secondary" disabled={busy !== null} onClick={() => void loadTransactions()}>
        Load Transactions sample
      </Button>
      <Button variant="secondary" disabled={busy !== null} onClick={() => void loadFiveThousand()}>
        Load 5,000 rows
      </Button>
      <Button variant="secondary" disabled={busy !== null} onClick={() => void timeQueries()}>
        Time queries
      </Button>
      <p role="status" className="text-meta">
        {busy !== null && message === null ? `${busy}…` : message}
      </p>
      <PerfEntries />
      {timings.length > 0 ? (
        <table className="w-full text-left text-caption">
          <caption className="sr-only">Query timings in milliseconds</caption>
          <thead>
            <tr className="text-muted">
              <th scope="col">Query</th>
              <th scope="col" className="text-right">
                First
              </th>
              <th scope="col" className="text-right">
                Median
              </th>
              <th scope="col" className="text-right">
                Rows
              </th>
            </tr>
          </thead>
          <tbody>
            {timings.map((timing) => (
              <tr key={timing.name}>
                <td>{timing.name}</td>
                <td className="text-right tabular-nums">{timing.firstMs.toFixed(1)}</td>
                <td className="text-right tabular-nums">{timing.medianMs.toFixed(1)}</td>
                <td className="text-right tabular-nums">{timing.rows}</td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : null}
    </Card>
  );
}
