import { describe, expect, it } from "vitest";
import { easterSunday, isSaPublicHoliday, saPublicHolidays } from "./sa-public-holidays";

describe("easterSunday (computus)", () => {
  it.each([
    [2008, "2008-03-23"],
    [2018, "2018-04-01"],
    [2019, "2019-04-21"],
    [2024, "2024-03-31"],
    [2025, "2025-04-20"],
    [2026, "2026-04-05"],
    [2027, "2027-03-28"],
    [2038, "2038-04-25"], // latest possible date
    [2285, "2285-03-22"], // earliest possible date
  ])("Easter %i is %s", (year, date) => {
    expect(easterSunday(year)).toBe(date);
  });
});

describe("saPublicHolidays", () => {
  it("lists 2026, with Women's Day (Sunday) moved to Monday", () => {
    expect(saPublicHolidays(2026)).toEqual([
      { date: "2026-01-01", name: "New Year's Day" },
      { date: "2026-03-21", name: "Human Rights Day" },
      { date: "2026-04-03", name: "Good Friday" },
      { date: "2026-04-06", name: "Family Day" },
      { date: "2026-04-27", name: "Freedom Day" },
      { date: "2026-05-01", name: "Workers' Day" },
      { date: "2026-06-16", name: "Youth Day" },
      { date: "2026-08-09", name: "National Women's Day" },
      { date: "2026-08-10", name: "National Women's Day (observed)" },
      { date: "2026-09-24", name: "Heritage Day" },
      { date: "2026-12-16", name: "Day of Reconciliation" },
      { date: "2026-12-25", name: "Christmas Day" },
      { date: "2026-12-26", name: "Day of Goodwill" },
    ]);
  });

  it("moves a Sunday holiday to the Monday (Youth Day 2024)", () => {
    expect(isSaPublicHoliday("2024-06-16")).toBe(true);
    expect(isSaPublicHoliday("2024-06-17")).toBe(true);
  });

  it("does not move a Saturday holiday (Human Rights Day 2026)", () => {
    expect(isSaPublicHoliday("2026-03-23")).toBe(false);
  });

  it("adds no extra day when the Monday is already a holiday (Christmas 2022 on a Sunday)", () => {
    // Section 2(1) makes the Monday a holiday, and the Monday is the Day of Goodwill already.
    // Any further day off (27 Dec) would be a one-off presidential declaration, not the Act.
    expect(isSaPublicHoliday("2022-12-26")).toBe(true);
    expect(isSaPublicHoliday("2022-12-27")).toBe(false);
  });

  it("knows Easter-based holidays", () => {
    expect(isSaPublicHoliday("2024-03-29")).toBe(true); // Good Friday
    expect(isSaPublicHoliday("2024-04-01")).toBe(true); // Family Day
    expect(isSaPublicHoliday("2024-03-28")).toBe(false);
  });

  it("is false for an ordinary working day", () => {
    expect(isSaPublicHoliday("2026-12-03")).toBe(false);
  });
});
