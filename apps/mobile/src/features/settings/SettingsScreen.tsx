import { accountIdOf, type Statement } from "@checkzy/core";
import {
  BellIcon,
  Button,
  CalendarIcon,
  Card,
  ChevronRightIcon,
  cn,
  ListRow,
  LockIcon,
  PlusIcon,
  RowList,
  ScreenHeader,
  ShieldIcon,
  SparklesIcon,
  TrashIcon,
} from "@checkzy/ui";
import { Link, useNavigate } from "@tanstack/react-router";
import { lazy, Suspense, useRef, useState, type ChangeEvent, type ReactNode } from "react";
import { useAppSettings } from "../../app/app-settings";
import { APP_VERSION } from "../../app/app-version";
import { DEV_TOOLS, flags } from "../../app/flags";
import { HOME_PATH } from "../../app/paths";
import { countTransactions } from "../import/format";
import { accountNames } from "../accounts/accounts";
import { useImportedStatements } from "../import/queries";
import { IMPORT_PATH } from "../import/statement-picker";
import { describePayday } from "../payday/payday-text";
import { BackupSheet } from "./BackupSheet";
import { DeleteAllDialog } from "./DeleteAllDialog";
import { DeleteStatementDialog } from "./DeleteStatementDialog";
import { useBackupStatus, useDeleteStatement } from "./queries";
import { RestoreSheet } from "./RestoreSheet";
import { lastBackupText } from "./settings-text";
import { StatementRow } from "./StatementRow";

// Widened to boolean: the On-device AI row (CHE-11) shows only with the `ai` flag on.
const AI_ENABLED: boolean = flags.ai;

// Build-time flag: in a release build this is `null` and the panel's chunk is never emitted.
const DevToolsPanel = DEV_TOOLS
  ? lazy(() => import("../../app/dev/DevToolsPanel").then((module) => ({ default: module.DevToolsPanel })))
  : null;

/** 17 Settings: payday, imported statements, backup and restore, privacy, delete all data. */
export function SettingsScreen() {
  const [backupOpen, setBackupOpen] = useState(false);
  const [deleteAllOpen, setDeleteAllOpen] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  return (
    <div className="flex flex-col">
      <ScreenHeader title="Settings" />
      <div className="flex flex-col gap-5 px-4 pb-6">
        <p role="status" className={cn("text-meta text-text", notice === null && "sr-only")}>
          {notice}
        </p>
        <YourMoney onNotice={setNotice} />
        <BackupAndRestore
          onBackUp={() => {
            setBackupOpen(true);
          }}
        />
        <Section id="settings-privacy" title="AI & privacy">
          <Card>
            <RowList>
              {AI_ENABLED ? (
                <li>
                  <ListRow
                    leading={<SparklesIcon aria-hidden="true" className="size-5 shrink-0 text-primary" />}
                    title="On-device AI"
                    subtitle="Off · model not downloaded"
                  />
                </li>
              ) : null}
              <li>
                <ListRow leading={<LockIcon aria-hidden="true" className="size-5 shrink-0 text-primary" />} title="Privacy" subtitle="Nothing leaves your phone" />
              </li>
              <li>
                <ListRow asChild leading={<TrashIcon aria-hidden="true" className="size-5 shrink-0 text-danger" />} title={<span className="text-danger">Delete all data</span>}>
                  <button
                    type="button"
                    onClick={() => {
                      setDeleteAllOpen(true);
                    }}
                  />
                </ListRow>
              </li>
            </RowList>
          </Card>
        </Section>
        <p className="text-center text-meta text-muted">Checkzy v{APP_VERSION} · Made in South Africa</p>
        {DevToolsPanel ? (
          <Suspense fallback={null}>
            <DevToolsPanel />
          </Suspense>
        ) : null}
      </div>
      <BackupSheet
        open={backupOpen}
        onOpenChange={setBackupOpen}
        onSaved={() => {
          setBackupOpen(false);
          setNotice("Backup saved. Keep the passphrase somewhere safe.");
        }}
      />
      <DeleteAllDialog
        open={deleteAllOpen}
        onOpenChange={setDeleteAllOpen}
        onBackUpFirst={() => {
          setDeleteAllOpen(false);
          setBackupOpen(true);
        }}
      />
    </div>
  );
}

function Section({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section aria-labelledby={id} className="flex flex-col gap-2">
      <h2 id={id} className="text-caption font-bold tracking-wide text-muted uppercase">
        {title}
      </h2>
      {children}
    </section>
  );
}

function YourMoney({ onNotice }: { onNotice: (notice: string) => void }) {
  const navigate = useNavigate();
  const statements = useImportedStatements();
  const deleteStatement = useDeleteStatement();
  const [confirming, setConfirming] = useState<Statement | null>(null);
  const imported = statements.data ?? [];
  const accounts = accountNames(imported);

  return (
    <Section id="settings-money" title="Your money">
      <Card>
        <RowList>
          <li>
            <ListRow
              asChild
              leading={<CalendarIcon aria-hidden="true" className="size-5 shrink-0 text-primary" />}
              title="Payday"
              trailing={
                <span className="flex items-center gap-1">
                  <PaydayValue />
                  <ChevronRightIcon aria-hidden="true" className="size-5 text-muted" />
                </span>
              }
            >
              <Link to="/settings/payday" />
            </ListRow>
          </li>
          {statements.isError ? (
            <li>
              <p role="alert" className="px-4 py-3 text-meta text-danger">
                Couldn't load your statements.
              </p>
            </li>
          ) : null}
          {accounts.list.map(({ id, name }) => (
            <li key={id}>
              {accounts.several && <h3 className="px-4 pt-3 text-meta font-semibold text-muted">{name}</h3>}
              <ul aria-label={`${name} statements`}>
                {imported
                  .filter((statement) => accountIdOf(statement) === id)
                  .map((statement) => (
                    <li key={statement.id}>
                      <StatementRow statement={statement} accounts={accounts} onDelete={setConfirming} />
                    </li>
                  ))}
              </ul>
            </li>
          ))}
          <li>
            <ListRow asChild leading={<PlusIcon aria-hidden="true" className="size-5 shrink-0 text-primary" />} title={<span className="text-primary">Import another statement</span>}>
              <button type="button" onClick={() => void navigate({ to: IMPORT_PATH })} />
            </ListRow>
          </li>
        </RowList>
      </Card>
      {deleteStatement.isError ? (
        <p role="alert" className="text-meta text-danger">
          Couldn't delete the statement. Nothing was changed.
        </p>
      ) : null}
      <DeleteStatementDialog
        statement={confirming}
        accounts={accounts}
        pending={deleteStatement.isPending}
        onCancel={() => {
          setConfirming(null);
        }}
        onConfirm={(statement) => {
          deleteStatement.mutate(statement.id, {
            onSuccess: ({ deletedTransactions, keptTransactions }) => {
              const kept = keptTransactions > 0 ? ` ${countTransactions(keptTransactions)} kept, another statement covers them.` : "";
              onNotice(`Statement deleted. ${countTransactions(deletedTransactions)} removed.${kept}`);
            },
            onSettled: () => {
              setConfirming(null);
            },
          });
        }}
      />
    </Section>
  );
}

function PaydayValue() {
  const { data, isPending, isError } = useAppSettings();
  const text = isPending ? "Loading…" : isError ? "Couldn't load" : data.payday === null ? "Not set" : describePayday(data.payday);
  return <span className="text-body font-normal text-muted">{text}</span>;
}

function BackupAndRestore({ onBackUp }: { onBackUp: () => void }) {
  const navigate = useNavigate();
  const status = useBackupStatus();
  const inputRef = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const nudge = status.data?.nudge === true;

  const handlePick = (event: ChangeEvent<HTMLInputElement>) => {
    const picked = event.target.files?.[0] ?? null;
    // Cleared so picking the same file again still fires a change.
    event.target.value = "";
    setFile(picked);
  };

  return (
    <Section id="settings-backup" title="Backup & restore">
      <Card tone={nudge ? "callout" : "default"} className="flex flex-col gap-4 p-4">
        <div className="flex items-start gap-3">
          {nudge ? (
            <BellIcon aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-on-amber-soft" />
          ) : (
            <ShieldIcon aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-primary" />
          )}
          <div className="flex min-w-0 flex-col gap-0.5">
            <p className="text-heading font-bold break-words">
              {status.isPending ? "Checking your last backup…" : status.isError ? "Couldn't check your last backup" : lastBackupText(status.data)}
            </p>
            <p className="text-meta break-words text-muted">
              {nudge
                ? "Time for a fresh backup. It takes a minute and keeps your history if you lose this phone."
                : "Encrypted file you keep. We'll nudge you after 30 days."}
            </p>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <Button onClick={onBackUp}>Back up now</Button>
          <Button
            variant="secondary"
            onClick={() => {
              inputRef.current?.click();
            }}
          >
            Restore
          </Button>
        </div>
        {/* The system picker (no storage permission); any file type, the signature check decides. */}
        <input ref={inputRef} type="file" aria-label="Backup file" tabIndex={-1} hidden onChange={handlePick} />
      </Card>
      <RestoreSheet
        file={file}
        onClose={() => {
          setFile(null);
        }}
        onRestored={() => {
          setFile(null);
          void navigate({ to: HOME_PATH, replace: true });
        }}
      />
    </Section>
  );
}
