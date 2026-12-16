import { backUp, backupStatus, deleteAllData, restoreBackup, SETTINGS_KEYS } from "@checkzy/core";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { appSettingsKey } from "../../app/app-settings";
import { useContainer } from "../../app/container-context";
import { statementKeys } from "../import/queries";
import { useSyncReminders } from "../subscriptions/queries";
import { transactionKeys } from "../transactions/queries";

/** Under transactionKeys.all: an import or a delete changes what there is to back up. */
export const settingsKeys = {
  backupStatus: () => [...transactionKeys.all, "backup-status"] as const,
  dataCounts: () => [...transactionKeys.all, "data-counts"] as const,
};

/** "Last backup: 12 days ago" and whether to nudge. */
export function useBackupStatus() {
  const { settings, statements, transactions, clock } = useContainer();
  return useQuery({
    queryKey: settingsKeys.backupStatus(),
    queryFn: async () => {
      const [lastBackupAt, imported, count] = await Promise.all([settings.get(SETTINGS_KEYS.lastBackupAt), statements.list(), transactions.count()]);
      const firstImportAt = imported.map((statement) => statement.importedAt).sort()[0] ?? null;
      return backupStatus({ lastBackupAt, firstImportAt, hasData: count > 0, now: clock.now() });
    },
  });
}

/** What Delete all data will remove (19 Delete all data). */
export function useDataCounts() {
  const { statements, transactions } = useContainer();
  return useQuery({
    queryKey: settingsKeys.dataCounts(),
    queryFn: async () => ({ transactions: await transactions.count(), statements: (await statements.list()).length }),
  });
}

function useRefreshEverything() {
  const queryClient = useQueryClient();
  return () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: transactionKeys.all, refetchType: "all" }),
      queryClient.invalidateQueries({ queryKey: statementKeys.all, refetchType: "all" }),
    ]);
}

/** Deletes one imported statement; Home, Transactions and Subscriptions refresh and reminders are rescheduled. */
export function useDeleteStatement() {
  const { statements } = useContainer();
  const refresh = useRefreshEverything();
  const syncReminders = useSyncReminders();
  return useMutation({
    mutationFn: (id: string) => statements.remove(id),
    onSuccess: async () => {
      syncReminders();
      await refresh();
    },
  });
}

/** "Back up now": seal with the passphrase, then Android's Save to dialog. */
export function useBackUp() {
  const { backupData, backupCipher, hasher, randomBytes, clock, backupFiles, settings } = useContainer();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ passphrase, confirmation }: { passphrase: string; confirmation: string }) =>
      backUp({ data: backupData, cipher: backupCipher, hasher, randomBytes, clock, saver: backupFiles, settings }, passphrase, confirmation),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: settingsKeys.backupStatus() }),
  });
}

/** Restore replaces everything, payday and onboarding included, so every cached query goes. */
export function useRestoreBackup() {
  const { backupData, backupCipher, hasher } = useContainer();
  const queryClient = useQueryClient();
  const syncReminders = useSyncReminders();
  return useMutation({
    mutationFn: async ({ file, passphrase }: { file: Uint8Array; passphrase: string }) =>
      restoreBackup({ data: backupData, cipher: backupCipher, hasher }, file, passphrase),
    onSuccess: async () => {
      // The start-up gate reads settings with a static staleTime: drop them so the restored payday is read.
      queryClient.removeQueries({ queryKey: appSettingsKey });
      await queryClient.invalidateQueries({ refetchType: "all" });
      syncReminders();
    },
  });
}

/** "Delete everything": reminders, database file and key, cached PDFs; then a cold restart into onboarding. */
export function useDeleteAllData() {
  const { reminders, eraser, restartApp } = useContainer();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => deleteAllData({ reminders, eraser }),
    onSuccess: () => {
      queryClient.clear();
      restartApp();
    },
  });
}
