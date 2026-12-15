import { renderHook } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { perfEntries, recordTiming, useTimeToReady } from "./perf-log";

describe("perf log (dev builds)", () => {
  it("records a timing", () => {
    recordTiming("Database open", 12.5);

    expect(perfEntries()).toContainEqual({ name: "Database open", ms: 12.5 });
  });

  it("records time to ready once per mount, when ready turns true", () => {
    const { rerender } = renderHook(({ ready }) => {
      useTimeToReady("Screen ready", ready);
    }, { initialProps: { ready: false } });
    expect(perfEntries().filter((entry) => entry.name === "Screen ready")).toHaveLength(0);

    rerender({ ready: true });
    rerender({ ready: true });

    expect(perfEntries().filter((entry) => entry.name === "Screen ready")).toHaveLength(1);
  });
});
