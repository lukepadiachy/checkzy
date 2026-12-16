import { describe, expect, it } from "vitest";
import { formatDay, formatFullDay } from "./format-day";

const today = new Date(2024, 11, 12);

describe("formatDay", () => {
  it("shows weekday, day and month for this year", () => {
    expect(formatDay("2024-12-11", today)).toBe("Wed 11 Dec");
  });

  it("adds the year for an earlier year", () => {
    expect(formatDay("2021-03-01", today)).toBe("Mon 1 Mar 2021");
  });

  it("does not shift the date across time zones", () => {
    expect(formatDay("2024-01-01", today)).toBe("Mon 1 Jan");
  });
});

describe("formatFullDay", () => {
  it("always shows the year", () => {
    expect(formatFullDay("2026-12-11")).toBe("Fri 11 Dec 2026");
  });
});
