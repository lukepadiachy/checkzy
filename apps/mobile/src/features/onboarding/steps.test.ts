import { describe, expect, it } from "vitest";
import { isOnboardingPath, onboardingStepIndex, previousOnboardingStep } from "./steps";

describe("onboarding steps", () => {
  it.each([
    ["/onboarding", null],
    ["/onboarding/privacy", "/onboarding"],
    ["/onboarding/payday", "/onboarding/privacy"],
    ["/onboarding/payday/", "/onboarding/privacy"],
    ["/onboarding/first-import", "/onboarding/payday"],
    ["/", null],
    ["/settings", null],
  ])("back from %s goes to %s", (path, previous) => {
    expect(previousOnboardingStep(path)).toBe(previous);
  });

  it("knows which paths are onboarding", () => {
    expect(isOnboardingPath("/onboarding")).toBe(true);
    expect(isOnboardingPath("/onboarding/payday")).toBe(true);
    expect(isOnboardingPath("/onboardingx")).toBe(false);
    expect(isOnboardingPath("/")).toBe(false);
  });

  it("numbers the steps from zero", () => {
    expect(onboardingStepIndex("/onboarding")).toBe(0);
    expect(onboardingStepIndex("/onboarding/first-import")).toBe(3);
    expect(onboardingStepIndex("/settings")).toBe(-1);
  });
});
