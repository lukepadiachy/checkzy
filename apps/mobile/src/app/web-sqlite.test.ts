import { afterEach, describe, expect, it, vi } from "vitest";
import { startWebSqlite } from "./web-sqlite";

vi.mock("jeep-sqlite/loader", () => ({
  defineCustomElements: vi.fn(() => {
    if (customElements.get("jeep-sqlite") === undefined) customElements.define("jeep-sqlite", class extends HTMLElement {});
  }),
}));

afterEach(() => {
  document.querySelectorAll("jeep-sqlite").forEach((element) => {
    element.remove();
  });
});

describe("startWebSqlite", () => {
  it("adds one jeep-sqlite element and initialises the IndexedDB store", async () => {
    const store = { initWebStore: vi.fn(() => Promise.resolve()) };

    await startWebSqlite(store);
    await startWebSqlite(store);

    expect(document.querySelectorAll("jeep-sqlite")).toHaveLength(1);
    expect(store.initWebStore).toHaveBeenCalledTimes(2);
  });
});
