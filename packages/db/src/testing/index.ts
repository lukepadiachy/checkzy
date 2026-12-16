import type { MerchantNormaliser } from "@checkzy/core";
import { createStore, type CheckzyStore } from "../store";
import { createNodeSqliteDriver } from "./node-sqlite-driver";

export { aTransaction } from "./fixtures";
export { createNodeSqliteDriver } from "./node-sqlite-driver";

/** Test default: the merchant is the description's first word ("KWIKSPAR SAMPLE 0001" is "KWIKSPAR"). Apps pass the real one. */
export const firstWordMerchants: MerchantNormaliser = {
  merchantName: (description) => description.trim().split(/\s+/)[0] ?? "",
};

export interface TestStoreOptions {
  readonly path?: string;
  readonly merchants?: MerchantNormaliser;
}

/** A migrated, empty store on in-memory SQLite, for tests anywhere in the workspace. */
export function createTestStore({ path = ":memory:", merchants = firstWordMerchants }: TestStoreOptions = {}): CheckzyStore {
  // A new connection per open, so an erased store starts again on a fresh, empty database (as on the phone).
  return createStore(() => Promise.resolve(createNodeSqliteDriver(path)), { merchants });
}
