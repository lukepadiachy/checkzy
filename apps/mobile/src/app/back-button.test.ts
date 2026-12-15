import { describe, expect, it } from "vitest";
import { decideBackAction } from "./back-button";

describe("decideBackAction", () => {
  it("exits only from Home", () => {
    expect(decideBackAction("/", true)).toBe("exit");
  });

  it("goes back through history on other screens", () => {
    expect(decideBackAction("/transactions", true)).toBe("history-back");
  });

  it("falls back to Home when there is no history (cold start on a deep screen)", () => {
    expect(decideBackAction("/settings", false)).toBe("go-home");
  });
});
