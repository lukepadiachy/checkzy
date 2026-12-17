import { describe, expect, it } from "vitest";
import { newestStatementEnd, staleStatementEnd } from "./statement-freshness";

const ending = (...ends: string[]) => ends.map((periodEnd) => ({ periodEnd }));

describe("newestStatementEnd", () => {
  it("is null with no statements", () => {
    expect(newestStatementEnd([])).toBeNull();
  });

  it("picks the latest end whatever the order", () => {
    expect(newestStatementEnd(ending("2026-10-31", "2026-11-30", "2026-09-30"))).toBe("2026-11-30");
  });
});

describe("staleStatementEnd", () => {
  it("the ticket example: ends 30 Nov, today 16 Dec, is stale", () => {
    expect(staleStatementEnd(ending("2026-11-30"), "2026-12-16")).toBe("2026-11-30");
  });

  it("ending today or yesterday is current", () => {
    expect(staleStatementEnd(ending("2026-12-16"), "2026-12-16")).toBeNull();
    expect(staleStatementEnd(ending("2026-12-15"), "2026-12-16")).toBeNull();
  });

  it("two days before today is stale (the threshold is more than one day)", () => {
    expect(staleStatementEnd(ending("2026-12-14"), "2026-12-16")).toBe("2026-12-14");
  });

  it("only the newest statement counts", () => {
    expect(staleStatementEnd(ending("2026-10-31", "2026-12-16"), "2026-12-16")).toBeNull();
  });

  it("counts across a month and a year end", () => {
    expect(staleStatementEnd(ending("2026-12-31"), "2027-01-01")).toBeNull();
    expect(staleStatementEnd(ending("2026-12-30"), "2027-01-01")).toBe("2026-12-30");
  });

  it("a statement ending after today is not stale", () => {
    expect(staleStatementEnd(ending("2026-12-20"), "2026-12-16")).toBeNull();
  });

  it("no statement (sample rows only) gives no hint", () => {
    expect(staleStatementEnd([], "2026-12-16")).toBeNull();
  });
});
