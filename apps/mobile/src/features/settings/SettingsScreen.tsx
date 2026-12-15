import { CalendarIcon, Card, ListRow, RowList, ScreenHeader, SettingsIcon } from "@checkzy/ui";
import { lazy, Suspense } from "react";
import { useAppSettings } from "../../app/app-settings";
import { DEV_TOOLS } from "../../app/flags";
import { describePayday } from "../payday/payday-text";

// Build-time flag: in a release build this is `null` and the panel's chunk is never emitted.
const DevToolsPanel = DEV_TOOLS
  ? lazy(() => import("../../app/dev/DevToolsPanel").then((module) => ({ default: module.DevToolsPanel })))
  : null;

/** 17 Settings. The payday is read-only here; editing it, backup and privacy arrive in CHE-10. */
export function SettingsScreen() {
  return (
    <div className="flex flex-col">
      <ScreenHeader title="Settings" />
      <div className="flex flex-col gap-4 px-4">
        <section aria-labelledby="settings-money" className="flex flex-col gap-2">
          <h2 id="settings-money" className="text-caption font-bold tracking-wide text-muted uppercase">
            Your money
          </h2>
          <Card>
            <RowList>
              <li>
                <ListRow
                  leading={<CalendarIcon aria-hidden="true" className="size-5 shrink-0 text-primary" />}
                  title="Payday"
                  trailing={<PaydayValue />}
                />
              </li>
            </RowList>
          </Card>
        </section>
        <Card className="flex flex-col items-start gap-2 p-4">
          <SettingsIcon aria-hidden="true" className="size-6 text-primary" />
          <p className="text-heading font-bold">More settings are on the way</p>
          <p className="text-body text-muted">Changing payday, statements, backup and privacy. Coming in CHE-10.</p>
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

function PaydayValue() {
  const { data, isPending, isError } = useAppSettings();
  const text = isPending
    ? "Loading…"
    : isError
      ? "Couldn't load"
      : data.payday === null
        ? "Not set"
        : describePayday(data.payday);
  return <span className="text-body font-normal text-muted">{text}</span>;
}
