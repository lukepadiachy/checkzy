import { describe, expect, it } from "vitest";
import { cycleFor, dayOfMonthRule, DEFAULT_PAYDAY_RULE, LAST_WORKING_DAY, paydayInMonth } from "./payday";

const onThe = dayOfMonthRule;

describe("cycleFor: the ticket's examples (today is Thursday 3 December 2026)", () => {
  const today = "2026-12-03";

  it.each([
    ["the 25th", onThe(25), "2026-11-25", "2026-12-24"],
    ["the 1st", onThe(1), "2026-12-01", "2026-12-31"],
    ["the 31st (November has 30 days)", onThe(31), "2026-11-30", "2026-12-30"],
    ["the last working day", LAST_WORKING_DAY, "2026-11-30", "2026-12-30"],
  ] as const)("paid on %s: %s to %s", (_name, rule, start, end) => {
    expect(cycleFor(rule, today)).toEqual({ start, end });
  });

  it("defaults to the 25th", () => {
    expect(DEFAULT_PAYDAY_RULE).toEqual({ kind: "day-of-month", day: 25 });
  });
});

describe("cycleFor: boundaries", () => {
  it("starts a new cycle on payday itself", () => {
    expect(cycleFor(onThe(25), "2026-12-25")).toEqual({ start: "2026-12-25", end: "2027-01-24" });
  });

  it("is still in the old cycle the day before payday", () => {
    expect(cycleFor(onThe(25), "2026-11-24")).toEqual({ start: "2026-10-25", end: "2026-11-24" });
  });

  it("crosses the year end", () => {
    expect(cycleFor(onThe(25), "2027-01-10")).toEqual({ start: "2026-12-25", end: "2027-01-24" });
    expect(cycleFor(onThe(1), "2026-12-31")).toEqual({ start: "2026-12-01", end: "2026-12-31" });
    expect(cycleFor(onThe(1), "2027-01-01")).toEqual({ start: "2027-01-01", end: "2027-01-31" });
  });

  it("crosses the year end on the last working day", () => {
    // 31 Dec 2026 is a Thursday; 31 Jan 2027 is a Sunday, so January's payday is Friday the 29th.
    expect(cycleFor(LAST_WORKING_DAY, "2027-01-02")).toEqual({ start: "2026-12-31", end: "2027-01-28" });
  });
});

describe("cycleFor: February and leap years", () => {
  it.each([
    [29, 2028, "2028-02-29"],
    [30, 2028, "2028-02-29"],
    [31, 2028, "2028-02-29"],
    [29, 2027, "2027-02-28"],
    [30, 2027, "2027-02-28"],
    [31, 2027, "2027-02-28"],
    [28, 2027, "2027-02-28"],
  ])("the %ith in February %i is %s", (day, year, payday) => {
    expect(paydayInMonth(onThe(day), year, 2)).toBe(payday);
  });

  it("the 30th: a cycle starting on leap day ends the day before 30 March", () => {
    expect(cycleFor(onThe(30), "2028-03-15")).toEqual({ start: "2028-02-29", end: "2028-03-29" });
  });

  it("the 31st: paid on 28 Feb in a common year, then 31 March", () => {
    expect(cycleFor(onThe(31), "2027-02-28")).toEqual({ start: "2027-02-28", end: "2027-03-30" });
  });

  it("the 29th: in a common year February's payday is the 28th", () => {
    expect(cycleFor(onThe(29), "2027-03-01")).toEqual({ start: "2027-02-28", end: "2027-03-28" });
    expect(cycleFor(onThe(29), "2028-03-01")).toEqual({ start: "2028-02-29", end: "2028-03-28" });
  });
});

describe("paydayInMonth: weekends and public holidays", () => {
  it("keeps a set day even on a weekend or holiday (the 25th of December is a Friday holiday)", () => {
    expect(paydayInMonth(onThe(25), 2026, 12)).toBe("2026-12-25");
    expect(paydayInMonth(onThe(31), 2026, 10)).toBe("2026-10-31"); // Saturday
  });

  it("last working day: the 31st is a Saturday, so Friday the 30th", () => {
    expect(paydayInMonth(LAST_WORKING_DAY, 2026, 10)).toBe("2026-10-30");
  });

  it("last working day: skips a Sunday and a Saturday", () => {
    expect(paydayInMonth(LAST_WORKING_DAY, 2027, 1)).toBe("2027-01-29");
  });

  it("last working day: skips Good Friday at the end of March (2024)", () => {
    // 31 Mar Sunday, 30 Mar Saturday, 29 Mar Good Friday.
    expect(paydayInMonth(LAST_WORKING_DAY, 2024, 3)).toBe("2024-03-28");
  });

  it("last working day: skips Good Friday on the 30th (2018)", () => {
    // 31 Mar Saturday, 30 Mar Good Friday.
    expect(paydayInMonth(LAST_WORKING_DAY, 2018, 3)).toBe("2018-03-29");
  });

  it("last working day: a month ending on a weekday is the last day", () => {
    expect(paydayInMonth(LAST_WORKING_DAY, 2026, 12)).toBe("2026-12-31");
    expect(paydayInMonth(LAST_WORKING_DAY, 2026, 11)).toBe("2026-11-30");
  });

  it("last working day: the cycle runs to the day before a holiday-shifted payday", () => {
    // March 2024's payday moves back to the 28th, so February's cycle ends on the 27th.
    expect(cycleFor(LAST_WORKING_DAY, "2024-03-10")).toEqual({ start: "2024-02-29", end: "2024-03-27" });
  });
});

describe("dayOfMonthRule", () => {
  it.each([0, 32, 1.5, Number.NaN])("rejects %s", (day) => {
    expect(() => dayOfMonthRule(day)).toThrow(RangeError);
  });
});
