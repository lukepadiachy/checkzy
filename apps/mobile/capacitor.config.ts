import type { CapacitorConfig } from "@capacitor/cli";

const config: CapacitorConfig = {
  appId: "za.co.checkzy.app",
  appName: "Checkzy",
  webDir: "dist",
  android: {
    // Financial app: never load http content into the WebView.
    allowMixedContent: false,
    // Transparent WebView: until the page paints, the theme's window background shows
    // through (#F6F7F5 light, #0B1514 dark) instead of the WebView's default white.
    backgroundColor: "#00000000",
  },
  plugins: {
    SplashScreen: {
      // The app hides the splash as soon as the first screen renders (AppShell);
      // this is only the safety net if that never happens.
      launchAutoHide: true,
      launchShowDuration: 2000,
      launchFadeOutDuration: 200,
    },
  },
};

export default config;
