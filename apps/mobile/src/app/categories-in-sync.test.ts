import { createTestStore } from "@checkzy/db/testing";
import { describe, expect, it } from "vitest";
import { CATEGORIES } from "../features/transactions/categories";

describe("category ids", () => {
  it("are the same in the picker and in the database seed, in the same order", async () => {
    const stored = await createTestStore().categories.list();

    expect(stored.map(({ id, label }) => ({ id, label }))).toEqual(CATEGORIES.map(({ id, label }) => ({ id, label })));
  });
});
