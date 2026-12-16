import type { CapacitorConfig } from "@capacitor/cli";

const config: CapacitorConfig = {
  appId: "za.co.checkzy.app",
  appName: "Checkzy",
  webDir: "dist",
  // Capacitor's default ("debug") logs every plugin call's arguments and results to logcat in
  // debug builds: that would include the database passphrase (setEncryptionSecret) and every
  // query's financial data. Nothing is logged in any build. Debug the WebView via chrome://inspect.
  loggingBehavior: "none",
  android: {
    // Financial app: never load http content into the WebView.
    allowMixedContent: false,
    // Transparent WebView: until the page paints, the theme's window background shows
    // through (#F6F7F5 light, #0B1514 dark) instead of the WebView's default white.
    backgroundColor: "#00000000",
  },
  plugins: {
    CapacitorSQLite: {
      // SQLCipher on. The passphrase is kept in EncryptedSharedPreferences under an
      // Android Keystore master key (AES-256-GCM); see packages/db/src/encryption-secret.ts.
      androidIsEncryption: true,
      // No biometric gate on opening the database (would block every cold start).
      androidBiometric: { biometricAuth: false, biometricTitle: "", biometricSubTitle: "" },
    },
    LocalNotifications: {
      // Monochrome status-bar icon (Android draws it in white) and the brand teal accent.
      smallIcon: "ic_stat_checkzy",
      iconColor: "#0F766E",
    },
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
