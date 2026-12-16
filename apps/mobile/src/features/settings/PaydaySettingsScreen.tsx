import type { PaydayRule } from "@checkzy/core";
import { Button, ScreenHeader } from "@checkzy/ui";
import { useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { useAppSettings, useSavePayday } from "../../app/app-settings";
import { PaydayPicker } from "../payday/PaydayPicker";

/** Settings > Payday: the 03 Payday picker; saving moves Home to the new cycle at once. */
export function PaydaySettingsScreen() {
  const navigate = useNavigate();
  const settings = useAppSettings();
  const back = () => void navigate({ to: "/settings", replace: true });
  return (
    <div className="flex flex-col">
      <ScreenHeader title="Payday" subtitle="Checkzy tracks spending from payday to payday." onBack={back} backLabel="Back to Settings" />
      <div className="flex flex-col gap-4 px-4 pb-6">
        {settings.isPending ? <p className="text-body text-muted">Loading…</p> : null}
        {settings.isError ? (
          <p role="alert" className="text-body text-danger">
            Couldn't load your payday.
          </p>
        ) : null}
        {settings.data?.payday ? <PaydayForm saved={settings.data.payday} onSaved={back} /> : null}
      </div>
    </div>
  );
}

function PaydayForm({ saved, onSaved }: { saved: PaydayRule; onSaved: () => void }) {
  const savePayday = useSavePayday();
  const [rule, setRule] = useState<PaydayRule>(saved);
  return (
    <>
      <PaydayPicker rule={rule} onChange={setRule} />
      {savePayday.isError ? (
        <p role="alert" className="text-meta text-danger">
          Couldn't save your payday. Try again.
        </p>
      ) : null}
      <Button
        disabled={savePayday.isPending}
        onClick={() => {
          savePayday.mutate(rule, { onSuccess: onSaved });
        }}
      >
        Save payday
      </Button>
    </>
  );
}
