/**
 * Stand-in for DevToolsPanel in builds without the developer tools (vite.config.ts aliases
 * the real module to this one), so no sample data or seeding code reaches a release APK.
 */
export function DevToolsPanel() {
  return null;
}
