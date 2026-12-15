import { describe, expect, it } from "vitest";
import {
  addDays,
  daysInMonth,
  isLeapYear,
  isoDate,
  isWeekend,
  localIsoDate,
  parseIsoDate,
  shiftMonth,
  weekday,
} from "./calendar";

describe("calendar dates", () => {
  it.each([
    [2024, true],
    [2028, true],
    [2000, true],
    [2026, false],
    [2100, false],
  ])("leap year %i is %s", (year, leap) => {
    expect(isLeapYear(year)).toBe(leap);
  });

  it.each([
    [2028, 2, 29],
    [2027, 2, 28],
    [2026, 11, 30],
    [2026, 12, 31],
  ])("%i-%i has %i days", (year, month, days) => {
    expect(daysInMonth(year, month)).toBe(days);
  });

  it("pads an ISO date", () => {
    expect(isoDate(2026, 3, 5)).toBe("2026-03-05");
  });

  it.each([
    [2026, 2, 29],
    [2026, 13, 1],
    [2026, 4, 31],
    [2026, 1, 0],
  ])("rejects %i-%i-%i, which does not exist", (year, month, day) => {
    expect(() => isoDate(year, month, day)).toThrow(RangeError);
  });

  it.each(["2026-02-30", "26-12-03", "2026-12-3", "not a date"])("rejects %s when parsing", (value) => {
    expect(() => parseIsoDate(value)).toThrow(RangeError);
  });

  it("adds days across month, year and leap-day boundaries", () => {
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(addDays("2027-01-01", -1)).toBe("2026-12-31");
    expect(addDays("2028-02-28", 1)).toBe("2028-02-29");
    expect(addDays("2028-03-01", -1)).toBe("2028-02-29");
  });

  it("knows the day of the week", () => {
    expect(weekday("2026-12-03")).toBe(4); // Thursday
    expect(isWeekend("2026-10-31")).toBe(true); // Saturday
    expect(isWeekend("2026-11-30")).toBe(false); // Monday
  });

  it("shifts months across year ends", () => {
    expect(shiftMonth(2026, 12, 1)).toEqual({ year: 2027, month: 1 });
    expect(shiftMonth(2027, 1, -1)).toEqual({ year: 2026, month: 12 });
  });

  it("reads today's date from the phone's local clock, not UTC", () => {
    // 00:30 local on 1 Dec. In SAST (UTC+2) that instant is still 30 Nov in UTC.
    expect(localIsoDate(new Date(2026, 11, 1, 0, 30))).toBe("2026-12-01");
    expect(localIsoDate(new Date(2026, 10, 30, 23, 59))).toBe("2026-11-30");
  });
});
