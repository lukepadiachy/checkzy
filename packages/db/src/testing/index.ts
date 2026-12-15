import { createStore, type CheckzyStore } from "../store";
import { createNodeSqliteDriver } from "./node-sqlite-driver";

export { createNodeSqliteDriver } from "./node-sqlite-driver";

/** A migrated, empty store on in-memory SQLite, for tests anywhere in the workspace. */
export function createTestStore(path = ":memory:"): CheckzyStore {
  const driver = createNodeSqliteDriver(path);
  return createStore(() => Promise.resolve(driver));
}
