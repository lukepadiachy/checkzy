import { useNavigate } from "@tanstack/react-router";
import { useEffect } from "react";
import { useImportSession } from "../features/import/import-session-context";
import { IMPORT_PATH } from "../features/import/statement-picker";
import { useContainer } from "./container-context";

const REJECTED_AS = { "not-pdf": "unsupported", "too-large": "too-large", unreadable: "unreadable" } as const;

/** Starts an import for every PDF shared into Checkzy (cold start included) and shows it. Renders nothing. */
export function ShareIntake() {
  const { sharedStatements } = useContainer();
  const session = useImportSession();
  const navigate = useNavigate();

  useEffect(() => {
    let stop: (() => void) | null = null;
    let active = true;
    void sharedStatements
      .listen((shared) => {
        if (shared.kind === "file") session.start(shared.file);
        else session.showProblem(REJECTED_AS[shared.reason]);
        void navigate({ to: IMPORT_PATH });
      })
      .then((unsubscribe) => {
        if (active) stop = unsubscribe;
        else unsubscribe();
      });
    return () => {
      active = false;
      stop?.();
    };
  }, [sharedStatements, session, navigate]);

  return null;
}
