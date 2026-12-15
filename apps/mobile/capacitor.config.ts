import type { CapacitorConfig } from "@capacitor/cli";

const config: CapacitorConfig = {
  appId: "za.co.checkzy.app",
  appName: "Checkzy",
  webDir: "dist",
  android: {
    // Financial app: never load http content into the WebView.
    allowMixedContent: false,
  },
};

export default config;
