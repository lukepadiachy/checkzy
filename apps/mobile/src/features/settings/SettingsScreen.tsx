import { Card, ScreenHeader, SettingsIcon } from "@checkzy/ui";
import { lazy, Suspense } from "react";
import { DEV_TOOLS } from "../../app/flags";

// Build-time flag: in a release build this is `null` and the panel's chunk is never emitted.
const DevToolsPanel = DEV_TOOLS
  ? lazy(() => import("../../app/dev/DevToolsPanel").then((module) => ({ default: module.DevToolsPanel })))
  : null;

/** Shell placeholder (17 Settings header). Payday, backup and privacy settings arrive in CHE-10. */
export function SettingsScreen() {
  return (
    <div className="flex flex-col">
      <ScreenHeader title="Settings" />
      <div className="flex flex-col gap-4 px-4">
        <Card className="flex flex-col items-start gap-2 p-4">
          <SettingsIcon aria-hidden="true" className="size-6 text-primary" />
          <p className="text-heading font-bold">Settings are on the way</p>
          <p className="text-body text-muted">Payday, backup and privacy settings. Coming in CHE-10.</p>
        </Card>
        {DevToolsPanel ? (
          <Suspense fallback={null}>
            <DevToolsPanel />
          </Suspense>
        ) : null}
      </div>
    </div>
  );
}
