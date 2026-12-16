import { useQuery } from "@tanstack/react-query";
import { useContainer } from "../../app/container-context";

export const statementKeys = { all: ["statements"] as const };

/** Imported statements, newest period first (05 Import, "Already imported"). */
export function useImportedStatements() {
  const { statements } = useContainer();
  return useQuery({ queryKey: statementKeys.all, queryFn: () => statements.list() });
}
