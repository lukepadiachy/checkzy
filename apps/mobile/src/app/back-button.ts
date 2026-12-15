import { App } from "@capacitor/app";
import { Capacitor, type PluginListenerHandle } from "@capacitor/core";
import type { AppRouter } from "./router";

export type BackAction = "history-back" | "go-home" | "exit";

const HOME_PATH = "/";

/**
 * Android back button: go back through history, fall back to Home, and only exit from
 * Home, so the user is never trapped. Open sheets/dialogs will close first once they exist.
 */
export function decideBackAction(pathname: string, canGoBack: boolean): BackAction {
  if (pathname === HOME_PATH) return "exit";
  return canGoBack ? "history-back" : "go-home";
}

/** Registers the native listener. No-op in the browser, where the browser owns "back". */
export async function registerBackButton(router: AppRouter): Promise<PluginListenerHandle | null> {
  if (!Capacitor.isNativePlatform()) return null;

  return App.addListener("backButton", ({ canGoBack }) => {
    const action = decideBackAction(router.state.location.pathname, canGoBack);
    switch (action) {
      case "history-back":
        router.history.back();
        return;
      case "go-home":
        void router.navigate({ to: HOME_PATH });
        return;
      case "exit":
        void App.exitApp();
        return;
      default: {
        const unhandled: never = action;
        throw new Error(`Unhandled back action: ${String(unhandled)}`);
      }
    }
  });
}
