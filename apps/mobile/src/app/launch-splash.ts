import { Capacitor } from "@capacitor/core";
import { SplashScreen } from "@capacitor/splash-screen";

/** The one splash call the app makes; a seam so tests can pass a fake. */
export interface SplashHider {
  hide: () => Promise<void>;
}

/**
 * Hides the native launch splash (Android 12 SplashScreen API, see capacitor.config.ts).
 * Called once the first screen has rendered. No-op in the browser, which has no splash.
 */
export async function hideLaunchSplash(
  isNative: boolean = Capacitor.isNativePlatform(),
  splash: SplashHider = SplashScreen,
): Promise<void> {
  if (!isNative) return;
  await splash.hide();
}
