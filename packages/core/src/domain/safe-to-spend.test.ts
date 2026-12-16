import { describe, expect, it } from "vitest";
import { cycleFor, dayOfMonthRule, daysToPayday, previousCycle } from "./payday";
import { safeToSpend } from "./safe-to-spend";

const onThe25th = dayOfMonthRule(25);

describe("daysToPayday", () => {
  it("counts today: 16 Dec to payday on 25 Dec is 9 days", () => {
    expect(daysToPayday(cycleFor(onThe25th, "2026-12-16"), "2026-12-16")).toBe(9);
  });

  it("is 1 on the last day of the cycle", () => {
    expect(daysToPayday(cycleFor(onThe25th, "2026-12-24"), "2026-12-24")).toBe(1);
  });

  it("is the whole cycle on payday itself", () => {
    expect(daysToPayday(cycleFor(onThe25th, "2026-12-25"), "2026-12-25")).toBe(31);
  });
});

describe("cycle rollover", () => {
  it("a new cycle starts on payday: 25 Dec is 25 Dec to 24 Jan", () => {
    expect(cycleFor(onThe25th, "2026-12-24")).toEqual({ start: "2026-11-25", end: "2026-12-24" });
    expect(cycleFor(onThe25th, "2026-12-25")).toEqual({ start: "2026-12-25", end: "2027-01-24" });
  });

  it("the previous cycle ends the day before this one starts", () => {
    expect(previousCycle(onThe25th, { start: "2026-11-25", end: "2026-12-24" })).toEqual({
      start: "2026-10-25",
      end: "2026-11-24",
    });
  });
});

describe("safeToSpend", () => {
  it("the ticket example: R18 450 in, R17 163 spent, 9 days is R1 287 left and R143 a day (exact)", () => {
    expect(safeToSpend(1_845_000, 1_716_300, 9)).toEqual({
      left: { cents: 128_700 },
      perDay: { cents: 14_300 },
      over: { cents: 0 },
    });
  });

  it("rounds down to whole rands when it does not divide exactly (R1 287.50 / 9 = R143.05 is R143)", () => {
    expect(safeToSpend(1_845_050, 1_716_300, 9).perDay).toEqual({ cents: 14_300 });
  });

  it("rounds down even just under the next rand (R1 000 / 3 = R333.33 is R333)", () => {
    expect(safeToSpend(100_000, 0, 3).perDay).toEqual({ cents: 33_300 });
  });

  it("spent more than came in: R0 a day and by how much", () => {
    expect(safeToSpend(1_000_000, 1_120_050, 9)).toEqual({
      left: { cents: -120_050 },
      perDay: { cents: 0 },
      over: { cents: 120_050 },
    });
  });

  it("spent exactly what came in: R0 a day, not over", () => {
    expect(safeToSpend(500_000, 500_000, 5)).toEqual({ left: { cents: 0 }, perDay: { cents: 0 }, over: { cents: 0 } });
  });

  it("rejects zero days", () => {
    expect(() => safeToSpend(1, 0, 0)).toThrow(RangeError);
  });
});
