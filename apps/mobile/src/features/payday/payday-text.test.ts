import { dayOfMonthRule, LAST_WORKING_DAY } from "@checkzy/core";
import { describe, expect, it } from "vitest";
import { describePayday, ordinal } from "./payday-text";

describe("payday text", () => {
  it.each([
    [1, "1st"],
    [2, "2nd"],
    [3, "3rd"],
    [4, "4th"],
    [11, "11th"],
    [12, "12th"],
    [13, "13th"],
    [21, "21st"],
    [22, "22nd"],
    [23, "23rd"],
    [25, "25th"],
    [31, "31st"],
  ])("%i is %s", (day, text) => {
    expect(ordinal(day)).toBe(text);
  });

  it("describes a payday for Settings", () => {
    expect(describePayday(dayOfMonthRule(25))).toBe("25th of the month");
    expect(describePayday(LAST_WORKING_DAY)).toBe("Last working day of the month");
  });
});
