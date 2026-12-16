import { describe, expect, it } from "vitest";
import { countTransactions, formatFileSize, formatPercent } from "./format";

describe("import formatting", () => {
  it.each([
    [412 * 1024, "412 KB"],
    [300, "1 KB"],
    [1.45 * 1024 * 1024, "1.4 MB"],
  ])("%i bytes is %s", (bytes, text) => {
    expect(formatFileSize(bytes)).toBe(text);
  });

  it("rounds percentages down", () => {
    expect(formatPercent(611, 612)).toBe("99%");
    expect(formatPercent(612, 612)).toBe("100%");
    expect(formatPercent(0, 0)).toBe("0%");
  });

  it("counts transactions", () => {
    expect(countTransactions(1)).toBe("1 transaction");
    expect(countTransactions(612)).toBe("612 transactions");
  });
});
