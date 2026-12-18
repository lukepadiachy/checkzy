import { describe, expect, it } from "vitest";
import { addDays, isoDate } from "./calendar";
import { money } from "./money";
import type { PaydayCycle } from "./payday";
import { detectRecurring, expectedDate, nextChargeOnOrAfter, recurringMarker, type Charge, type RecurringSeries } from "./recurring";
import { workingDayOnOrAfter } from "./working-days";

// Every charge here is invented sample data in Capitec's description format.

const TODAY = "2026-12-16";
const CYCLE: PaydayCycle = { start: "2026-11-25", end: "2026-12-24" };
const OPTIONS = { today: TODAY, cycle: CYCLE };

let sequence = 0;

function charge(date: string, cents: number, merchantKey: string, description: string, categoryId: string | null = "subscriptions"): Charge {
  sequence += 1;
  return { id: `c-${String(sequence).padStart(4, "0")}`, date, amount: money(-cents), description, categoryId, merchantKey, accountId: null };
}

/** The 1st of each month from Jul to Dec 2026, moved to the next working day like a real debit order run. */
function monthlyDates(day: number, months: readonly number[], year = 2026, shift = true): string[] {
  return months.map((month) => {
    const date = isoDate(year, month, day);
    return shift ? workingDayOnOrAfter(date) : date;
  });
}

const JUL_TO_DEC = [7, 8, 9, 10, 11, 12];

/** Background noise every history has: salary-free card spending at a few shops. */
function groceries(): Charge[] {
  const amounts = [34_260, 81_200, 12_995, 145_040, 56_710, 23_480, 99_900, 41_150];
  const rows: Charge[] = [];
  for (let day = 0, index = 0; day < 170; day += 4, index += 1) {
    const date = addDays("2026-07-01", day);
    if (date > TODAY) break;
    rows.push(charge(date, amounts[index % amounts.length] ?? 10_000, "checkers", "Card Purchase: Checkers Hyper Sample (Card 0000)", "groceries"));
  }
  return rows;
}

function virginActive(): Charge[] {
  return monthlyDates(1, JUL_TO_DEC).map((date, index) =>
    charge(date, index < 4 ? 62_900 : 68_900, "virgin active", "Debit Order: Virgin Active", "medical-health"),
  );
}

function spotify(): Charge[] {
  const rows = monthlyDates(3, JUL_TO_DEC, 2026, false).map((date) =>
    charge(date, 6_999, "spotify", "Recurring Card Purchase: Spotify (Card 0000)"),
  );
  rows.push(charge("2026-12-03", 6_999, "spotify", "Recurring Card Purchase: Spotify (Card 0000)"));
  return rows;
}

function appleComBill(): Charge[] {
  return [charge("2026-11-28", 5_900, "applecom bill", "Recurring Card Purchase: AppleCom Bill (Card 0000)")];
}

function showmax(months = JUL_TO_DEC): Charge[] {
  return monthlyDates(5, months, 2026, false).map((date) => charge(date, 9_900, "showmax", "Recurring Card Purchase: Showmax (Card 0000)"));
}

function find(series: readonly RecurringSeries[], id: string): RecurringSeries {
  const found = series.find((item) => item.id === id);
  if (found === undefined) throw new Error(`${id} was not detected`);
  return found;
}

describe("recurringMarker", () => {
  it.each([
    ["Debit Order: Virgin Active", "debit-order"],
    ["DEBIT ORDER SAMPLE INSURANCE 0000", "debit-order"],
    ["Recurring Card Purchase: Netflix.Com (Card 0000)", "recurring-card"],
    ["Card Purchase: Checkers Hyper (Card 0000)", null],
    ["Immediate Payment: Sample Friend", null],
    ["DebiCheck Sample Home Loans 4000000001", "debit-order"],
    ["Internal Debit Order Sample Life Cover", "debit-order"],
    ["Magtape Debit Sample Mobile 0000000000", "debit-order"],
    ["Scheduled Payment To Sample Levies", null],
  ])("%s is %s", (description, marker) => {
    expect(recurringMarker(description)).toBe(marker);
  });
});

describe("DetectRecurring: the ticket's examples", () => {
  const history = [...groceries(), ...virginActive(), ...spotify(), ...appleComBill(), ...showmax()];
  const series = detectRecurring(history, OPTIONS);

  it("Virgin Active R629 x4 then R689 is monthly and went up R60 in November", () => {
    const virgin = find(series, "virgin active");
    expect(virgin.cadence).toBe("monthly");
    expect(virgin.occurrences.map((item) => item.amountCents)).toEqual([62_900, 62_900, 62_900, 62_900, 68_900, 68_900]);
    expect(virgin.flags.wentUp).toEqual({ fromCents: 62_900, toCents: 68_900, on: "2026-11-02" });
    expect(virgin.evidence).toMatchObject({ marker: "debit-order", anchorDay: 1, occurrences: 6, periods: 6, onlyWorkingDayShifts: true });
    expect(virgin.nextExpected).toBe("2027-01-01");
    expect(virgin.lapsed).toBe(false);
  });

  it("two Spotify R69.99 charges on the same day are a possible duplicate", () => {
    const spotifySeries = find(series, "spotify");
    const latest = spotifySeries.occurrences.at(-1);
    expect(spotifySeries.flags.possibleDuplicate).toBe(true);
    expect(latest?.chargeIds).toHaveLength(2);
    expect(latest?.date).toBe("2026-12-03");
  });

  it("AppleCom Bill first charged this payday cycle is new", () => {
    const apple = find(series, "applecom bill");
    expect(apple.flags.isNew).toBe(true);
    expect(apple.evidence.occurrences).toBe(1);
    expect(apple.nextExpected).toBe("2026-12-28");
  });

  it("Showmax every month for 6 months is Check it", () => {
    expect(find(series, "showmax").flags.checkIt).toBe(true);
  });

  it("Checkers (often, varying amounts) is not a subscription", () => {
    expect(series.map((item) => item.id)).not.toContain("checkers");
  });

  it("finds exactly the four subscriptions", () => {
    expect(series.map((item) => item.id)).toEqual(["applecom bill", "showmax", "spotify", "virgin active"]);
  });
});

describe("DetectRecurring: one-off purchases", () => {
  it("a big monthly shop on about the same day, at varying amounts, is not a subscription", () => {
    const shops = monthlyDates(1, JUL_TO_DEC, 2026, false).map((date, index) =>
      charge(date, [180_000, 125_000, 210_000, 140_000, 260_000, 150_000][index] ?? 0, "checkers", "Card Purchase: Checkers (Card 0000)", "groceries"),
    );
    expect(detectRecurring([...shops, ...groceries()], OPTIONS)).toEqual([]);
  });

  it("a marked subscription at a shop you also visit every few days is still found", () => {
    const xtra = monthlyDates(9, JUL_TO_DEC, 2026, false).map((date) => charge(date, 3_900, "checkers", "Recurring Card Purchase: Checkers Xtra Savings Plus (Card 0000)"));
    const found = find(detectRecurring([...groceries(), ...xtra], OPTIONS), "checkers");
    expect(found.occurrences.map((item) => item.amountCents)).toEqual(Array(6).fill(3_900));
  });

  it("monthly cash withdrawals and savings round-ups are the user's own money, not subscriptions", () => {
    const cash = monthlyDates(25, JUL_TO_DEC, 2026, false)
      .filter((date) => date <= TODAY)
      .map((date) => charge(date, 50_000, "sample atm", "Cash Withdrawal: Sample ATM (Card 0000)", "other"));
    const roundUp = monthlyDates(1, JUL_TO_DEC).map((date) => charge(date, 4_500, "live better round-up transfer", "Live Better Round-up Transfer", "savings"));
    expect(detectRecurring([...cash, ...roundUp], OPTIONS)).toEqual([]);
  });

  it("an unmarked charge whose price changes every time is not a subscription", () => {
    const fuel = monthlyDates(9, [9, 10, 11], 2026, false).map((date, index) =>
      charge(date, [45_000, 61_000, 52_000][index] ?? 0, "sunny fuel stop", "Card Purchase: Sunny Fuel Stop (Card 0000)", "transport-fuel"),
    );
    expect(detectRecurring(fuel, OPTIONS)).toEqual([]);
  });

  it("two unmarked charges are not enough", () => {
    const rows = monthlyDates(18, [10, 11], 2026, false).map((date) => charge(date, 19_900, "netflix", "Card Purchase: Netflix.Com (Card 0000)"));
    expect(detectRecurring(rows, OPTIONS)).toEqual([]);
  });

  it("money in, and rows with no merchant, are ignored", () => {
    const refund = { ...charge("2026-12-01", 0, "sample shop", "Card Refund: Sample Shop"), amount: money(5_000) };
    const noMerchant = charge("2026-12-01", 1_000, "", "Fee: Card Purchase");
    expect(detectRecurring([refund, noMerchant], OPTIONS)).toEqual([]);
  });

  it("a shop that also bills a subscription keeps only the subscription's charges", () => {
    const subscription = monthlyDates(12, JUL_TO_DEC, 2026, false).map((date) => charge(date, 9_900, "takealot", "Card Purchase: Takealot More (Card 0000)"));
    const orders = ["2026-08-20", "2026-10-02"].map((date) => charge(date, 45_000, "takealot", "Card Purchase: Takealot (Card 0000)", "shopping"));
    const found = find(detectRecurring([...subscription, ...orders], OPTIONS), "takealot");
    expect(found.occurrences.map((item) => item.amountCents)).toEqual(Array(6).fill(9_900));
  });
});

describe("DetectRecurring: cadences", () => {
  it("annual: the same charge a year apart is yearly", () => {
    const rows = ["2025-03-10", "2026-03-12"].map((date) => charge(date, 49_900, "sample antivirus", "Card Purchase: Sample Antivirus (Card 0000)"));
    const found = find(detectRecurring(rows, OPTIONS), "sample antivirus");
    expect(found.cadence).toBe("yearly");
    expect(found.nextExpected).toBe("2027-03-10");
    expect(found.lapsed).toBe(false);
  });

  it("weekly: every Saturday for 8 weeks is weekly", () => {
    const rows = Array.from({ length: 8 }, (_, week) => charge(addDays("2026-10-24", 7 * week), 8_000, "sample car wash", "Card Purchase: Sample Car Wash (Card 0000)"));
    const found = find(detectRecurring(rows, OPTIONS), "sample car wash");
    expect(found.cadence).toBe("weekly");
    expect(found.evidence.anchorDay).toBe(6);
    expect(found.nextExpected).toBe("2026-12-19");
  });

  it("a skipped month does not break a monthly series", () => {
    const rows = monthlyDates(18, [7, 8, 10, 11], 2026, false).map((date) => charge(date, 19_900, "netflix", "Card Purchase: Netflix.Com (Card 0000)"));
    const found = find(detectRecurring(rows, OPTIONS), "netflix");
    expect(found.evidence).toMatchObject({ occurrences: 4, periods: 5, skippedPeriods: 1 });
  });

  it("two missed months in a row end the series: only the charges after the gap count", () => {
    const rows = monthlyDates(5, [5, 6, 9, 10, 11], 2026, false).map((date) => charge(date, 9_900, "showmax", "Card Purchase: Showmax (Card 0000)"));
    const found = find(detectRecurring(rows, OPTIONS), "showmax");
    expect(found.occurrences.map((item) => item.date)).toEqual(["2026-09-05", "2026-10-05", "2026-11-05"]);
  });

  it("a debit order moved past Easter (due Fri 3 Apr, run Tue 7 Apr) still matches", () => {
    const rows = monthlyDates(3, [1, 2, 3, 4, 5, 6], 2026).map((date) => charge(date, 15_000, "funeral cover", "Debit Order: Funeral Cover", "insurance"));
    const found = find(detectRecurring(rows, { today: "2026-06-20", cycle: { start: "2026-05-25", end: "2026-06-24" } }), "funeral cover");
    expect(found.occurrences.map((item) => item.date)).toContain("2026-04-07");
    expect(found.evidence.occurrences).toBe(6);
    expect(found.evidence.onlyWorkingDayShifts).toBe(true);
  });

  it("keeps the 31st as the anchor through short months", () => {
    const rows = ["2026-08-31", "2026-09-30", "2026-10-30", "2026-11-30"].map((date) => charge(date, 39_900, "vodacom", "Debit Order: Vodacom"));
    const found = find(detectRecurring(rows, OPTIONS), "vodacom");
    expect(found.evidence.anchorDay).toBe(30);
    expect(found.occurrences).toHaveLength(4);
  });
});

describe("DetectRecurring: flags", () => {
  it("a price drop is a price change but not 'went up'", () => {
    const rows = monthlyDates(1, JUL_TO_DEC).map((date, index) => charge(date, index < 3 ? 47_900 : 42_900, "dstv", "Debit Order: DStv", "entertainment"));
    const found = find(detectRecurring(rows, OPTIONS), "dstv");
    expect(found.evidence.priceChanges).toHaveLength(1);
    expect(found.flags.wentUp).toBeNull();
  });

  it("an increase three charges ago is no longer 'went up'", () => {
    const rows = monthlyDates(1, JUL_TO_DEC).map((date, index) => charge(date, index < 3 ? 62_900 : 68_900, "virgin active", "Debit Order: Virgin Active"));
    expect(find(detectRecurring(rows, OPTIONS), "virgin active").flags.wentUp).toBeNull();
  });

  it("usage-based bills that wobble by under 2% have no price change", () => {
    const rows = monthlyDates(28, [7, 8, 9, 10, 11], 2026, false).map((date, index) => charge(date, 39_900 + index * 150, "vodacom", "Debit Order: Vodacom"));
    expect(find(detectRecurring(rows, OPTIONS), "vodacom").evidence.priceChanges).toEqual([]);
  });

  it("not new when the merchant was charged before, or the history starts this cycle", () => {
    const older = [charge("2026-03-28", 5_900, "applecom bill", "Card Purchase: AppleCom Bill (Card 0000)"), ...appleComBill()];
    expect(find(detectRecurring([...older, ...groceries()], OPTIONS), "applecom bill").flags.isNew).toBe(false);
    expect(find(detectRecurring(appleComBill(), OPTIONS), "applecom bill").flags.isNew).toBe(false);
  });

  it("Check it needs 6 unbroken months, a card subscription and a discretionary category", () => {
    expect(find(detectRecurring(showmax([8, 9, 10, 11, 12]), OPTIONS), "showmax").flags.checkIt).toBe(false);
    const debitOrder = monthlyDates(1, JUL_TO_DEC).map((date) => charge(date, 47_900, "dstv", "Debit Order: DStv", "entertainment"));
    expect(find(detectRecurring(debitOrder, OPTIONS), "dstv").flags.checkIt).toBe(false);
    const insurance = showmax().map((row) => ({ ...row, categoryId: "insurance" }));
    expect(find(detectRecurring(insurance, OPTIONS), "showmax").flags.checkIt).toBe(false);
  });

  it("lapses after two missed monthly charges", () => {
    const gym = monthlyDates(1, [3, 4, 5, 6, 7, 8]).map((date) => charge(date, 34_900, "planet fitness", "Debit Order: Planet Fitness"));
    const latest = charge("2026-12-10", 10_000, "sample shop", "Card Purchase: Sample Shop (Card 0000)");
    expect(find(detectRecurring([...gym, latest], OPTIONS), "planet fitness").lapsed).toBe(true);
    const recent = charge("2026-10-08", 10_000, "sample shop", "Card Purchase: Sample Shop (Card 0000)");
    expect(find(detectRecurring([...gym, recent], OPTIONS), "planet fitness").lapsed).toBe(false);
  });
});

describe("DetectRecurring: deterministic", () => {
  it("gives the same answer whatever order the history comes in", () => {
    const history = [...groceries(), ...virginActive(), ...spotify(), ...appleComBill(), ...showmax()];
    const reversed = [...history].reverse();
    expect(detectRecurring(reversed, OPTIONS)).toEqual(detectRecurring(history, OPTIONS));
  });
});

describe("expected and next charge dates", () => {
  it("monthly keeps the anchor day, clamped to short months", () => {
    expect(expectedDate("monthly", "2027-01-31", 31, 1)).toBe("2027-02-28");
    expect(expectedDate("monthly", "2027-01-31", 31, 2)).toBe("2027-03-31");
    expect(expectedDate("yearly", "2024-02-29", 29, 1)).toBe("2025-02-28");
    expect(expectedDate("weekly", "2026-12-19", 6, -1)).toBe("2026-12-12");
  });

  it("the next charge is never in the past", () => {
    const virgin = find(detectRecurring(virginActive(), OPTIONS), "virgin active");
    expect(nextChargeOnOrAfter(virgin, "2026-12-16")).toBe("2027-01-01");
    expect(nextChargeOnOrAfter(virgin, "2027-01-02")).toBe("2027-02-01");
  });
});
