import { describe, expect, it, vi } from "vitest";
import { decideBackAction, handleBackPress, type BackButtonDeps } from "./back-button";
import { createBackStack } from "./back-stack";

function fakeDeps(pathname: string) {
  const deps = {
    backStack: createBackStack(),
    currentPath: () => pathname,
    historyBack: vi.fn(),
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

describe("decideBackAction", () => {
  it.each([
    [{ overlayOpen: true, pathname: "/", canGoBack: true }, "close-overlay"],
    [{ overlayOpen: false, pathname: "/transactions", canGoBack: true }, "history-back"],
    [{ overlayOpen: false, pathname: "/transactions", canGoBack: false }, "go-home"],
    [{ overlayOpen: false, pathname: "/", canGoBack: false }, "exit"],
  ] as const)("%o -> %s", (state, expected) => {
    expect(decideBackAction(state)).toBe(expected);
  });
});
