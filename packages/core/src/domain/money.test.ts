import { describe, expect, it } from "vitest";
import { add, money, subtract } from "./money";

describe("money", () => {
  it("holds an integer number of cents", () => {
    expect(money(124050).cents).toBe(124050);
  });

  it.each([0.5, Number.NaN, Number.POSITIVE_INFINITY, Number.MAX_SAFE_INTEGER + 1])(
    "rejects %s because it is not a safe integer",
    (value) => {
      expect(() => money(value)).toThrow(RangeError);
    },
  );
});

describe("add", () => {
  it("adds exactly, without float drift", () => {
    // 0.1 + 0.2 in floats is 0.30000000000000004; in cents it is exact.
    expect(add(money(10), money(20))).toEqual(money(30));
  });

  it("adds a negative amount", () => {
    expect(add(money(1000), money(-34260))).toEqual(money(-33260));
  });

  it("rejects a result beyond the safe integer range", () => {
    expect(() => add(money(Number.MAX_SAFE_INTEGER), money(1))).toThrow(RangeError);
  });
});

describe("subtract", () => {
  it("subtracts and can go negative", () => {
    expect(subtract(money(750), money(1000))).toEqual(money(-250));
  });

  it("does not mutate its inputs", () => {
    const a = money(500);
    subtract(a, money(100));
    expect(a.cents).toBe(500);
  });
});
