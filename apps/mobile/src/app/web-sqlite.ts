/** The one plugin call this needs; a seam so the start-up is testable. */
export interface WebStore {
  initWebStore(): Promise<void>;
}

const ELEMENT = "jeep-sqlite";

/**
 * Starts jeep-sqlite, the plugin's web implementation (sql.js in memory, saved to IndexedDB),
 * so `pnpm dev` in a browser uses the same database code as the phone. Dev server only:
 * the dynamic import sits behind import.meta.env.DEV, so release bundles do not contain it,
 * and the dev server serves its sql-wasm.wasm (vite.config.ts).
 */
export async function startWebSqlite(store: WebStore): Promise<void> {
  const { defineCustomElements } = await import("jeep-sqlite/loader");
  defineCustomElements(window);
  if (document.querySelector(ELEMENT) === null) document.body.append(document.createElement(ELEMENT));
  await customElements.whenDefined(ELEMENT);
  await store.initWebStore();
}
