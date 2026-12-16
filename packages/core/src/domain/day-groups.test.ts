import { describe, expect, it } from "vitest";
import { groupByDay } from "./day-groups";
import { money } from "./money";
import { tx } from "./testing";

/* Everything here is invented test data. */

describe("groupByDay", () => {
  const a = tx("2026-12-11", -34_260, "groceries");
  const b = tx("2026-12-11", -18_800, null);
  const c = tx("2026-12-11", -750, "bank-fees");
  const d = tx("2026-12-10", -85_000, "transport-fuel");

  it("puts a heading before each day, newest first, with that day's total", () => {
    const items = groupByDay([a, b, c, d]);
    expect(items.map((item) => (item.kind === "day" ? `${item.date} ${String(item.total.cents)}` : item.transaction.id))).toEqual([
      "2026-12-11 -53810",
      a.id,
      b.id,
      c.id,
      "2026-12-10 -85000",
      d.id,
    ]);
  });

  it("marks the first and last row of each day, so a day draws as one card", () => {
    const rows = groupByDay([a, b, c, d]).filter((item) => item.kind === "transaction");
    expect(rows.map((row) => [row.firstOfDay, row.lastOfDay])).toEqual([
      [true, false],
      [false, false],
      [false, true],
      [true, true],
    ]);
  });

  it("uses the whole day's total when only part of the day is loaded", () => {
    const [heading] = groupByDay([a], new Map([["2026-12-11", money(-53_810)]]));
    expect(heading).toEqual({ kind: "day", date: "2026-12-11", total: money(-53_810) });
  });

  it("money in and out net off in a day's total", () => {
    const [heading] = groupByDay([tx("2026-11-25", 1_845_000, "income"), tx("2026-11-25", -50_000, "groceries")]);
    expect(heading).toMatchObject({ total: money(1_795_000) });
  });

  it("is empty for no transactions", () => {
    expect(groupByDay([])).toEqual([]);
  });
});
