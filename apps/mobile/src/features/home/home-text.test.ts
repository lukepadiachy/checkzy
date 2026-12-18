import { describe, expect, it } from "vitest";
import { changeBadge, merchantInitials, recurringFlags, statementEndsText, timesPaid, whereItWentSummary } from "./home-text";

describe("changeBadge", () => {
  it.each([
    [{ kind: "up", percent: 38 } as const, "▲ 38%", "up 38% on last cycle"],
    [{ kind: "down", percent: 18 } as const, "▼ 18%", "down 18% on last cycle"],
    [{ kind: "new" } as const, "New", "new this cycle"],
  ])("%o shows %s", (change, text, spoken) => {
    expect(changeBadge(change)).toMatchObject({ text, spoken });
  });

  it("shows nothing when unchanged or with no last cycle", () => {
    expect(changeBadge({ kind: "unchanged" })).toBeNull();
    expect(changeBadge({ kind: "no-history" })).toBeNull();
  });
});

describe("whereItWentSummary", () => {
  const rent = { categoryId: "rent-home", spent: { cents: 520_000 }, change: { kind: "unchanged" } } as const;
  const takeaways = { categoryId: "takeaways", spent: { cents: 214_000 }, change: { kind: "up", percent: 38 } } as const;

  it("names the biggest category and the one that grew most", () => {
    const breakdown = { top: [rent, takeaways], other: { cents: 0 }, total: { cents: 1 }, biggestSharePercent: 30, grewMost: takeaways };
    expect(whereItWentSummary(breakdown)).toBe("Rent & Home is your biggest category at 30%. Takeaways grew the most.");
  });

  it("leaves out 'grew the most' when nothing grew, and is null with no spending", () => {
    const breakdown = { top: [rent], other: { cents: 0 }, total: { cents: 1 }, biggestSharePercent: 100, grewMost: null };
    expect(whereItWentSummary(breakdown)).toBe("Rent & Home is your biggest category at 100%.");
    expect(whereItWentSummary({ ...breakdown, top: [], biggestSharePercent: null })).toBeNull();
  });
});

describe("merchant rows", () => {
  it.each([
    ["Checkers", "Ch"],
    ["Uber Eats", "Ue"],
    ["Pick n Pay", "Pn"],
    ["McDonald's", "Mc"],
    ["A", "A"],
  ])("%s has initials %s", (name, initials) => {
    expect(merchantInitials(name)).toBe(initials);
  });

  it("says how many times it was paid", () => {
    expect(timesPaid(1)).toBe("Paid once");
    expect(timesPaid(7)).toBe("Paid 7 times");
  });
});

describe("recurringFlags", () => {
  it("lists only the flags that are set", () => {
    const summary = { count: 4, monthlyTotal: { cents: 221_398 }, yearlyTotal: { cents: 2_656_776 }, wentUp: 1, possibleDuplicates: 1, newCount: 1 };
    expect(recurringFlags(summary)).toBe("1 went up · 1 possible duplicate · 1 new");
    expect(recurringFlags({ ...summary, wentUp: 0, possibleDuplicates: 2, newCount: 0 })).toBe("2 possible duplicates");
  });
});

describe("statementEndsText", () => {
  it("names the day and month in the same year", () => {
    expect(statementEndsText([{ account: null, end: "2026-11-30" }], "2026-12-16")).toBe("Your statement ends 30 Nov.");
  });

  it("adds the year when the statement is from another year", () => {
    expect(statementEndsText([{ account: null, end: "2025-12-31" }], "2026-01-15")).toBe("Your statement ends 31 Dec 2025.");
  });

  it("names the account when there are several", () => {
    const fnb = { account: "FNB", end: "2026-11-30" };
    expect(statementEndsText([fnb], "2026-12-16")).toBe("Your FNB statement ends 30 Nov.");
    expect(statementEndsText([fnb, { account: "Capitec", end: "2026-12-01" }], "2026-12-16")).toBe(
      "Your FNB and Capitec statements are out of date.",
    );
  });
});
