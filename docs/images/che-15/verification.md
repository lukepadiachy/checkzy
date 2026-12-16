# CHE-15: status bar icons in dark mode (verification)

Checked on the `emulator-5554` Android emulator (API 37, edge-to-edge, gesture navigation unless noted). Not checked on a
real phone. Dev-tools debug build of `feat/che-15-status-bar-dark-mode`, 17 Dec 2026. Every screenshot uses
synthetic data: the app was reset (`clearState`) and filled with Settings > Developer tools > "Load Home sample".
The theme was switched with `adb -s emulator-5554 shell cmd uimode night yes|no`.

## Root cause

The theme was not the problem. A cold start in dark mode already showed light icons, and a cold start in light mode
showed dark ones. The icons only went wrong when **the phone's theme changed while Checkzy was open**, which is how
the CHE-7 to CHE-10 dark screenshots were taken.

- `MainActivity` handles `uiMode` itself (`android:configChanges` in the manifest), so a theme change does not
  recreate the activity. That keeps the WebView and the user's place on screen.
- Capacitor 8's built-in `SystemBars` plugin (`@capacitor/android` 8.7.1, `com.getcapacitor.plugin.SystemBars`) sets
  the icon colour at launch. Its `DEFAULT` style becomes `LIGHT` or `DARK` for the theme the app started in, and the
  plugin stores that result, not `DEFAULT`. On a configuration change, `handleOnConfigurationChanged` re-applies the
  stored result, so the icons keep the launch theme's colour. The same thing happens to the navigation bar icons and
  to the window background behind the transparent WebView (`setStyle` reads it from the launch theme).

## Fix

`MainActivity.onConfigurationChanged` calls `super` first, which lets the plugins (including `SystemBars`) react.
Then `SystemBarIcons.apply` sets the colours for the new configuration:

- `setAppearanceLightStatusBars` and `setAppearanceLightNavigationBars`: dark icons on the light theme, light icons
  on the dark one.
- The decor background: `@color/window_background`, which `values-night` already switches.

The decision is `SystemBarIcons.darkIcons(uiMode)`, a pure function that is unit-tested. No new dependency, plugin,
permission or JS code. Checkzy has no in-app theme toggle (dark mode follows `prefers-color-scheme`), so a JS port and
adapter were not needed.

## Results per acceptance criterion

| Criterion | Before | After | Screenshot |
|---|---|---|---|
| Dark mode: light icons on any screen | Dark icons once the phone switched to dark | Light icons | 01 (before), 02 (switched), 03 (cold start) |
| Light mode: dark icons | Correct | Correct | 04 |
| Theme switched while open, no restart | Icons kept the launch theme | Follow the theme both ways, same process (`pidof` 6441 before and after each switch) | 02 (light to dark), 05 (dark to light) |
| Splash readable in both themes | Light icons on emerald and on dark | Unchanged, light icons on both | 06, 07 |
| Navigation bar follows the theme | 3-button icons stayed dark on dark | 3-button icons light on dark and dark on light | 08 (before), 09, 10 |

Gesture navigation: Android picks the gesture handle's colour from what is behind it, so it was readable before the
fix too. 3-button navigation (`cmd overlay enable-exclusive --category com.android.internal.systemui.navbar.threebutton`)
shows the bug and the fix clearly. The emulator was put back to gesture navigation and night mode off afterwards.

No Checkzy crash in `adb -s emulator-5554 logcat -b crash`.

| | |
|---|---|
| ![before](01-before-dark-home-switched-while-open.png) 01 Before: switched to dark while open | ![after](02-after-dark-home-switched-while-open.png) 02 After: switched to dark while open |
| ![dark](03-after-dark-home-cold-start.png) 03 After: dark, cold start | ![light](04-after-light-home.png) 04 After: light |
| ![to light](05-after-dark-to-light-while-open.png) 05 After: dark to light while open | |
| ![splash light](06-splash-light.png) 06 Splash, light | ![splash dark](07-splash-dark.png) 07 Splash, dark |
| ![3-button before](08-before-dark-3-button-nav.png) 08 Before: 3-button nav, dark | ![3-button after](09-after-dark-3-button-nav.png) 09 After: 3-button nav, dark |
| ![3-button light](10-after-light-3-button-nav.png) 10 After: 3-button nav, light | |

## Commands

```text
./gradlew :app:testDebugUnitTest            (apps/mobile/android)
  za.co.checkzy.app.theme.SystemBarIconsTest  tests=4 failures=0 errors=0  (failed to compile before the fix)
  BackupFilePolicyTest 5/5, SharedPdfPolicyTest 6/6, ExampleUnitTest 1/1

CHECKZY_REAL_STATEMENT=/nonexistent pnpm turbo run lint typecheck test build --env-mode=loose
  Tasks: 20 successful, 20 total   (mobile: 298 passed, 8 skipped; real-statement test skipped)
```

## Maestro (all flows still pass)

`maestro --device emulator-5554 test apps/mobile/.maestro/`. Maestro 2.14.0, `emulator-5554` (Android emulator, not a real phone), dev-tools debug build of
`feat/che-15-status-bar-dark-mode`, 17 Dec 2026, light mode and gesture navigation, starting with only
`capitec-3-month.fake.pdf` in Downloads:

```text
[Passed] che-10-settings (2m 18s)
[Passed] che-7-home (31s)
[Passed] che-5-onboarding (15s)
[Passed] che-9-subscriptions (34s)
[Passed] che-4-category-survives-restart (32s)
[Passed] che-6-import-statement (22s)
[Passed] che-8-transactions (1m 34s)
7/7 Flows Passed in 6m 7s
```

## Open

- Android 7 to 11 (API 24 to 30) was not checked: there is no emulator for it here. The fix uses only AndroidX
  `WindowInsetsControllerCompat`, which supports those versions. On those versions core-splashscreen draws the splash in
  the app window, and `SystemBars` sets that window's icons at launch. So the light-mode splash there may show dark
  icons on emerald for its short run. This is a guess from the code, not a test result. It was not changed, to keep
  this fix small.
- If a later ticket calls `SystemBars.setStyle` from JavaScript with a fixed style (for example, a dark-only
  screen), `SystemBarIcons.apply` would replace it on the next configuration change. Nothing calls it today.
