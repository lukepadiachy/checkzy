import { describe, expect, it } from "vitest";
import { feeCents, incomeCents, spentCents } from "./money-flow";
import { spendChange, spendingBreakdown } from "./spending-breakdown";
import { tx } from "./testing";
import { topMerchants } from "./top-merchants";

const day = "2026-12-01";
const lastDay = "2026-11-01";

describe("money flow", () => {
  const rows = [
    tx(day, 1_845_000, "income"),
    tx(day, -50_000, "groceries"),
    tx(day, -2_750, "bank-fees"),
    tx(day, 1_000, "bank-fees"),
    tx(day, -10_000, "transfers"),
    tx(day, 5_000, null),
  ];

  it("spending is money out without fees (transfers included)", () => {
    expect(spentCents(rows)).toBe(60_000);
  });

  it("income is money in without fee refunds", () => {
    expect(incomeCents(rows)).toBe(1_850_000);
  });

  it("fees are bank-fees rows, net of refunds", () => {
    expect(feeCents(rows)).toBe(1_750);
  });
});

describe("spendChange", () => {
  it.each([
    [138_000, 100_000, { kind: "up", percent: 38 }],
    [82_000, 100_000, { kind: "down", percent: 18 }],
    [100_400, 100_000, { kind: "unchanged" }],
    [100_500, 100_000, { kind: "up", percent: 1 }],
    [50_000, 0, { kind: "new" }],
  ] as const)("%i now vs %i last cycle", (now, last, expected) => {
    expect(spendChange(now, last, true)).toEqual(expected);
  });

  it("shows nothing when the last cycle has no data at all", () => {
    expect(spendChange(50_000, 0, false)).toEqual({ kind: "no-history" });
  });
});

describe("spendingBreakdown", () => {
  const thisCycle = [
    tx(day, -520_000, "rent-home"),
    tx(day, -412_000, "groceries"),
    tx(day, -221_400, "subscriptions"),
    tx(day, -100_000, "takeaways"),
    tx(day, -114_000, "takeaways"),
    tx(day, -164_000, "transport-fuel"),
    tx(day, -90_000, "shopping"),
    tx(day, -60_000, "other"),
    tx(day, -34_900, null),
    tx(day, -2_750, "bank-fees"),
    tx(day, 1_845_000, "income"),
  ];
  const lastCycle = [
    tx(lastDay, -520_000, "rent-home"),
    tx(lastDay, -215_000, "subscriptions"),
    tx(lastDay, -155_000, "takeaways"),
    tx(lastDay, -200_000, "transport-fuel"),
  ];
  const result = spendingBreakdown(thisCycle, lastCycle);

  it("lists the top 5 categories, largest first", () => {
    expect(result.top.map((item) => [item.categoryId, item.spent.cents])).toEqual([
      ["rent-home", 520_000],
      ["groceries", 412_000],
      ["subscriptions", 221_400],
      ["takeaways", 214_000],
      ["transport-fuel", 164_000],
    ]);
  });

  it("puts the rest and the 'other' category into Other", () => {
    expect(result.other.cents).toBe(90_000 + 60_000 + 34_900);
  });

  it("adds up to total spending (fees and income left out)", () => {
    const sum = result.top.reduce((total, item) => total + item.spent.cents, result.other.cents);
    expect(sum).toBe(result.total.cents);
    expect(result.total.cents).toBe(spentCents(thisCycle));
  });

  it("compares each with the last cycle, 'New' when it had none", () => {
    expect(result.top.map((item) => item.change)).toEqual([
      { kind: "unchanged" },
      { kind: "new" },
      { kind: "up", percent: 3 },
      { kind: "up", percent: 38 },
      { kind: "down", percent: 18 },
    ]);
  });

  it("names the biggest share and the category that grew most", () => {
    expect(result.biggestSharePercent).toBe(30);
    expect(result.grewMost?.categoryId).toBe("takeaways");
  });

  it("has no Other row and no badges with few categories and no last cycle", () => {
    const small = spendingBreakdown([tx(day, -1_000, "groceries")], []);
    expect(small.other.cents).toBe(0);
    expect(small.top[0]?.change).toEqual({ kind: "no-history" });
    expect(small.grewMost).toBeNull();
  });

  it("is empty with no spending", () => {
    const empty = spendingBreakdown([tx(day, 5_000, "income")], []);
    expect(empty).toMatchObject({ top: [], other: { cents: 0 }, total: { cents: 0 }, biggestSharePercent: null });
  });
});

describe("topMerchants", () => {
  const name = (description: string) => description.replace(/^Card Purchase: /, "").replace(/ \(Card \d+\)$/, "");
  const rows = [
    ...Array.from({ length: 7 }, () => tx(day, -33_000, "groceries", "Card Purchase: Checkers (Card 1234)")),
    ...Array.from({ length: 11 }, () => tx(day, -13_272, "takeaways", "Card Purchase: Uber Eats (Card 1234)")),
    tx(day, -132_000, "transport-fuel", "Card Purchase: Engen (Card 1234)"),
    tx(day, -115_000, "shopping", "Takealot"),
    tx(day, -98_025, "groceries", "Woolworths"),
    tx(day, -10_000, "groceries", "Spar"),
    tx(day, -999_999, "bank-fees", "Fee"),
    tx(day, 999_999, "income", "Salary"),
    tx(day, -50_000, null, ""),
  ];

  it("returns the 5 biggest merchants by amount, with how many times each was paid", () => {
    expect(topMerchants(rows, name).map((m) => [m.name, m.spent.cents, m.payments])).toEqual([
      ["Checkers", 231_000, 7],
      ["Uber Eats", 145_992, 11],
      ["Engen", 132_000, 1],
      ["Takealot", 115_000, 1],
      ["Woolworths", 98_025, 1],
    ]);
  });
});
