import { createContext, useContext, useSyncExternalStore } from "react";
import type { ImportSession, ImportState } from "./import-session";

export const ImportSessionContext = createContext<ImportSession | null>(null);

export function useImportSession(): ImportSession {
  const session = useContext(ImportSessionContext);
  if (session === null) throw new Error("useImportSession must be used inside <Providers>");
  return session;
}

export function useImportState(): ImportState {
  const session = useImportSession();
  return useSyncExternalStore(session.subscribe, session.getState);
}
