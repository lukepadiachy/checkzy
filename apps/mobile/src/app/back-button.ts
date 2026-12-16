import { App } from "@capacitor/app";
import { Capacitor, type PluginListenerHandle } from "@capacitor/core";
import { ONBOARDING_START, previousOnboardingStep } from "../features/onboarding/steps";
import type { BackStack } from "./back-stack";
import { HOME_PATH } from "./paths";
import type { AppRouter } from "./router";

export type BackAction = "close-overlay" | "previous-step" | "history-back" | "go-up" | "go-home" | "exit";

/** The list a detail screen belongs to ("/subscriptions/dstv" is "/subscriptions"); null for a top-level screen. */
export function parentPath(pathname: string): string | null {
  const segments = pathname.split("/").filter((segment) => segment !== "");
  return segments.length > 1 ? `/${segments.slice(0, -1).join("/")}` : null;
}

export type BackState = {
  /** A sheet or dialog is registered on the back stack. */
  overlayOpen: boolean;
  pathname: string;
  /** From Capacitor's backButton event: the WebView has history to go back to. */
  canGoBack: boolean;
};

/**
 * Android back button priority: (a) close the open sheet/dialog and stay on the screen,
 * (b) in onboarding, go to the previous step (Welcome is the first screen, so it exits),
 * (c) go back through history, falling back to the screen's list (or Home) on a cold-started deep screen,
 * (d) exit only from Home (or Welcome) with nothing open, so the user is never trapped.
 */
export function decideBackAction({ overlayOpen, pathname, canGoBack }: BackState): BackAction {
  if (overlayOpen) return "close-overlay";
  if (previousOnboardingStep(pathname) !== null) return "previous-step";
  if (pathname === HOME_PATH || pathname === ONBOARDING_START) return "exit";
  if (canGoBack) return "history-back";
  // No history (a cold start, or entries a notification tap pushed, which the WebView skips): up to the list, else Home.
  return parentPath(pathname) === null ? "go-home" : "go-up";
}

/** Everything the handler touches, injected so all paths are unit-tested with fakes. */
export interface BackButtonDeps {
  backStack: BackStack;
  currentPath: () => string;
  historyBack: () => void;
  /** Onboarding: show the step before the current one. */
  previousStep: () => void;
  /** Opens a path (the list a detail screen belongs to). */
  goTo: (path: string) => void;
  goHome: () => void;
  exitApp: () => void;
}

/** Decides and performs one back press. Returns what it did. */
export function handleBackPress(canGoBack: boolean, deps: BackButtonDeps): BackAction {
  const action = decideBackAction({
    overlayOpen: deps.backStack.size > 0,
    pathname: deps.currentPath(),
    canGoBack,
  });
  switch (action) {
    case "close-overlay":
      deps.backStack.handleBack();
      return action;
    case "previous-step":
      deps.previousStep();
      return action;
    case "history-back":
      deps.historyBack();
      return action;
    case "go-up":
      deps.goTo(parentPath(deps.currentPath()) ?? HOME_PATH);
      return action;
    case "go-home":
      deps.goHome();
      return action;
    case "exit":
      deps.exitApp();
      return action;
    default: {
      const unhandled: never = action;
      throw new Error(`Unhandled back action: ${String(unhandled)}`);
    }
  }
}

/** Registers the native listener. No-op in the browser, where the browser owns "back". */
export async function registerBackButton(router: AppRouter, backStack: BackStack): Promise<PluginListenerHandle | null> {
  if (!Capacitor.isNativePlatform()) return null;

  const deps: BackButtonDeps = {
    backStack,
    currentPath: () => router.state.location.pathname,
    historyBack: () => {
      router.history.back();
    },
    previousStep: () => {
      // By the flow's order rather than history, so it is right after a restart too. Replacing
      // the entry keeps back-and-forth through the steps from piling up history.
      const previous = previousOnboardingStep(router.state.location.pathname);
      if (previous !== null) void router.navigate({ to: previous, replace: true });
    },
    goTo: (path) => {
      void router.navigate({ to: path, replace: true });
    },
    goHome: () => {
      void router.navigate({ to: HOME_PATH });
    },
    exitApp: () => {
      void App.exitApp();
    },
  };
  return App.addListener("backButton", ({ canGoBack }) => {
    handleBackPress(canGoBack, deps);
  });
}
