import { useQueryClient } from "@tanstack/react-query";
import { useCanGoBack, useRouter } from "@tanstack/react-router";
import { useEffect } from "react";
import { useBackHandler } from "../../app/back-stack-context";
import { useSyncReminders } from "../subscriptions/queries";
import { HOME_PATH } from "../../app/paths";
import { ImportingScreen } from "./ImportingScreen";
import { ImportProblemScreen } from "./ImportProblemScreen";
import { ImportResultScreen } from "./ImportResultScreen";
import { ImportScreen } from "./ImportScreen";
import { useImportSession, useImportState } from "./import-session-context";
import { PasswordScreen } from "./PasswordScreen";
import { toPickedStatementFile, useStatementPicker } from "./statement-picker";

/** /import: 05 Import, 06 Importing, 07 Result or 08 Errors, by the import's state. */
export function ImportRoute() {
  const session = useImportSession();
  const state = useImportState();
  const router = useRouter();
  const canGoBack = useCanGoBack();
  const queryClient = useQueryClient();
  const syncReminders = useSyncReminders();
  const picker = useStatementPicker((file) => {
    session.start(toPickedStatementFile(file));
  });

  const leave = () => {
    session.reset();
    if (canGoBack) router.history.back();
    else void router.navigate({ to: HOME_PATH, replace: true });
  };
  const goHome = () => {
    session.reset();
    void router.navigate({ to: HOME_PATH, replace: true });
  };

  // New rows change every list and can move next charges: refresh them and reschedule reminders once an import has saved.
  // refetchType "all" also refreshes screens that are not mounted (Home), so they never show their pre-import data on return.
  const saved = state.status === "done" ? state.summary.statement.id : null;
  useEffect(() => {
    if (saved === null) return;
    void queryClient.invalidateQueries({ refetchType: "all" });
    syncReminders();
  }, [saved, queryClient, syncReminders]);

  // Leaving /import (e.g. to the uncategorised list) forgets a finished import, so coming back starts fresh; a running (or saving) one is kept.
  useEffect(
    () => () => {
      if (session.getState().status !== "running") session.reset();
    },
    [session],
  );

  // Android back: Cancel while importing (nothing once saving), back to 05 from a prompt or problem, Home from the result.
  useBackHandler(state.status !== "idle", () => {
    if (state.status === "running" && state.progress.saving) return;
    if (state.status === "done") goHome();
    else session.reset();
  });

  return (
    <main className="flex min-h-dvh flex-col bg-bg px-safe pt-safe pb-safe text-text">
      {picker.input}
      {state.status === "idle" && <ImportScreen onBack={leave} onBrowse={picker.open} />}
      {state.status === "running" && (
        <ImportingScreen
          file={state.file}
          progress={state.progress}
          onCancel={() => {
            session.reset();
          }}
        />
      )}
      {state.status === "needs-password" && (
        <PasswordScreen
          wrongPassword={state.wrongPassword}
          onUnlock={(password) => {
            session.unlock(password);
          }}
          onChooseAnother={picker.open}
          onBack={() => {
            session.reset();
          }}
        />
      )}
      {state.status === "done" && (
        <ImportResultScreen
          summary={state.summary}
          onDone={goHome}
          onSeeSubscriptions={() => {
            session.reset();
            void router.navigate({ to: "/subscriptions", replace: true });
          }}
        />
      )}
      {state.status === "problem" && (
        <ImportProblemScreen
          reason={state.reason}
          existing={state.existing}
          onChooseAnother={picker.open}
          onGoHome={goHome}
          onBack={() => {
            session.reset();
          }}
        />
      )}
    </main>
  );
}
