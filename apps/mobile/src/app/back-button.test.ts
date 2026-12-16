import { describe, expect, it, vi } from "vitest";
import { decideBackAction, handleBackPress, parentPath, type BackButtonDeps } from "./back-button";
import { createBackStack } from "./back-stack";

function fakeDeps(pathname: string) {
  const deps = {
    backStack: createBackStack(),
    currentPath: () => pathname,
    historyBack: vi.fn(),
    previousStep: vi.fn(),
    goTo: vi.fn(),
    goHome: vi.fn(),
    exitApp: vi.fn(),
  } satisfies BackButtonDeps;
  return deps;
}

describe("handleBackPress", () => {
  it("(a) closes the open sheet and stays on the screen", () => {
    const deps = fakeDeps("/transactions/sample-1");
    const closeSheet = vi.fn();
    deps.backStack.push(closeSheet);

    expect(handleBackPress(true, deps)).toBe("close-overlay");

    expect(closeSheet).toHaveBeenCalledOnce();
    expect(deps.historyBack).not.toHaveBeenCalled();
    expect(deps.exitApp).not.toHaveBeenCalled();
  });

  it("(a) closes a sheet even on Home instead of exiting", () => {
    const deps = fakeDeps("/");
    deps.backStack.push(vi.fn());

    expect(handleBackPress(false, deps)).toBe("close-overlay");
    expect(deps.exitApp).not.toHaveBeenCalled();
  });

  it("(b) goes back through router history when nothing is open", () => {
    const deps = fakeDeps("/transactions/sample-1");

    expect(handleBackPress(true, deps)).toBe("history-back");

    expect(deps.historyBack).toHaveBeenCalledOnce();
    expect(deps.exitApp).not.toHaveBeenCalled();
  });

  it("(b) falls back to Home on a deep screen with no history (cold start)", () => {
    const deps = fakeDeps("/settings");

    expect(handleBackPress(false, deps)).toBe("go-home");
    expect(deps.goHome).toHaveBeenCalledOnce();
  });

  it("(c) exits the app from Home with nothing open, even if there is history", () => {
    const deps = fakeDeps("/");

    expect(handleBackPress(true, deps)).toBe("exit");

    expect(deps.exitApp).toHaveBeenCalledOnce();
    expect(deps.historyBack).not.toHaveBeenCalled();
  });
});

describe("handleBackPress in onboarding", () => {
  it.each(["/onboarding/privacy", "/onboarding/payday", "/onboarding/first-import"])(
    "goes to the previous step from %s, even with no history",
    (path) => {
      const deps = fakeDeps(path);

      expect(handleBackPress(false, deps)).toBe("previous-step");

      expect(deps.previousStep).toHaveBeenCalledOnce();
      expect(deps.historyBack).not.toHaveBeenCalled();
      expect(deps.exitApp).not.toHaveBeenCalled();
    },
  );

  it("exits the app from Welcome, the first screen", () => {
    const deps = fakeDeps("/onboarding");

    expect(handleBackPress(true, deps)).toBe("exit");
    expect(deps.exitApp).toHaveBeenCalledOnce();
  });
});

describe("decideBackAction", () => {
  it.each([
    [{ overlayOpen: true, pathname: "/", canGoBack: true }, "close-overlay"],
    [{ overlayOpen: false, pathname: "/transactions", canGoBack: true }, "history-back"],
    [{ overlayOpen: false, pathname: "/transactions", canGoBack: false }, "go-home"],
    [{ overlayOpen: false, pathname: "/", canGoBack: false }, "exit"],
    [{ overlayOpen: false, pathname: "/subscriptions/dstv", canGoBack: false }, "go-up"],
    [{ overlayOpen: false, pathname: "/subscriptions/dstv", canGoBack: true }, "history-back"],
    [{ overlayOpen: false, pathname: "/onboarding/payday", canGoBack: true }, "previous-step"],
    [{ overlayOpen: false, pathname: "/onboarding", canGoBack: true }, "exit"],
    [{ overlayOpen: true, pathname: "/onboarding/payday", canGoBack: true }, "close-overlay"],
  ] as const)("%o -> %s", (state, expected) => {
    expect(decideBackAction(state)).toBe(expected);
  });
});

describe("go up (CHE-9: a detail opened from a reminder notification)", () => {
  it("goes to the detail's list when there is no history to go back to", () => {
    const deps = fakeDeps("/subscriptions/virgin%20active");
    expect(handleBackPress(false, deps)).toBe("go-up");
    expect(deps.goTo).toHaveBeenCalledWith("/subscriptions");
    expect(deps.goHome).not.toHaveBeenCalled();
  });

  it("knows each screen's list", () => {
    expect(parentPath("/subscriptions/dstv")).toBe("/subscriptions");
    expect(parentPath("/transactions/t1")).toBe("/transactions");
    expect(parentPath("/subscriptions")).toBeNull();
    expect(parentPath("/")).toBeNull();
  });
});
