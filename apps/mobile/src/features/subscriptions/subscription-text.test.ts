import type { RecurringEvidence } from "@checkzy/core";
import { describe, expect, it } from "vitest";
import { biggestLine, ordinal, periodLabel, recurringReasons, shortRand } from "./subscription-text";

const EVIDENCE: RecurringEvidence = {
  cadence: "monthly",
  occurrences: 6,
  periods: 6,
  skippedPeriods: 0,
  anchorDay: 1,
  maxDriftDays: 1,
  onlyWorkingDayShifts: true,
  marker: "debit-order",
  priceChanges: [],
};

describe("subscription text", () => {
  it.each([[1, "1st"], [2, "2nd"], [3, "3rd"], [4, "4th"], [11, "11th"], [12, "12th"], [13, "13th"], [21, "21st"], [22, "22nd"], [31, "31st"]])(
    "ordinal %i is %s",
    (day, text) => {
      expect(ordinal(day)).toBe(text);
    },
  );

  it("short Rand drops .00 only", () => {
    expect(shortRand(6_000)).toBe("R60");
    expect(shortRand(6_050)).toBe("R60.50");
  });

  it("reasons read like design 15", () => {
    expect(recurringReasons(EVIDENCE)).toEqual([
      "Same merchant every month for 6 months",
      "Always charged on the 1st, give or take a day",
      "Same amount every time",
      "Marked as a debit order on your statement",
    ]);
  });

  it("reasons cover skipped months, weekend moves, price changes, card subscriptions, weekly and single charges", () => {
    expect(
      recurringReasons({
        ...EVIDENCE,
        occurrences: 5,
        skippedPeriods: 1,
        maxDriftDays: 3,
        marker: "recurring-card",
        priceChanges: [{ fromCents: 1, toCents: 2, on: "2026-11-01" }],
      }),
    ).toEqual([
      "Same merchant 5 times in 6 months (1 skipped)",
      "Charged on the 1st, or the next working day after a weekend or public holiday",
      "Price changed once",
      "Marked as a recurring card payment on your statement",
    ]);
    expect(recurringReasons({ ...EVIDENCE, cadence: "weekly", anchorDay: 6, periods: 8, occurrences: 8, maxDriftDays: 0, marker: null })).toEqual([
      "Same merchant every week for 8 weeks",
      "Always charged on a Saturday",
      "Same amount every time",
    ]);
    expect(recurringReasons({ ...EVIDENCE, occurrences: 1, periods: 1, marker: "recurring-card" })).toEqual([
      "Charged once so far, this payday cycle",
      "Marked as a recurring card payment on your statement",
    ]);
    expect(recurringReasons({ ...EVIDENCE, maxDriftDays: 3, onlyWorkingDayShifts: false, marker: null })[1]).toBe(
      "Charged around the 1st (within 3 days)",
    );
  });

  it("labels bars by month, day or year", () => {
    expect(periodLabel("monthly", "2026-11-01")).toBe("Nov");
    expect(periodLabel("weekly", "2026-12-05")).toBe("5 Dec");
    expect(periodLabel("yearly", "2026-03-10")).toBe("2026");
  });

  it("names the biggest three", () => {
    expect(biggestLine(["Virgin Active", "DStv", "Vodacom"], 71)).toBe("Virgin Active, DStv and Vodacom make up 71% of it.");
  });
});
