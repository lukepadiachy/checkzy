import { DEFAULT_PAYDAY_RULE, type PaydayRule } from "@checkzy/core";
import { Button } from "@checkzy/ui";
import { useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { useAppSettings, useSavePayday } from "../../app/app-settings";
import { PaydayPicker } from "../payday/PaydayPicker";
import { OnboardingPage } from "./OnboardingPage";

/** 03 Payday: pick a day of the month (25th by default) or the last working day. */
export function PaydayScreen() {
  const navigate = useNavigate();
  const settings = useAppSettings();
  const savePayday = useSavePayday();
  // Coming back from 04 shows what was chosen; a first visit starts on the 25th.
  const [rule, setRule] = useState<PaydayRule>(settings.data?.payday ?? DEFAULT_PAYDAY_RULE);

  return (
    <OnboardingPage
      step={2}
      footer={
        <>
          {savePayday.isError && (
            <p role="alert" className="text-meta text-danger">
              Couldn't save your payday. Try again.
            </p>
          )}
          <Button
            disabled={savePayday.isPending}
            onClick={() => {
              savePayday.mutate(rule, {
                onSuccess: () => void navigate({ to: "/onboarding/first-import" }),
              });
            }}
          >
            Continue
          </Button>
        </>
      }
    >
      <h1 className="font-display text-title font-bold">When do you get paid?</h1>
      <p className="text-body text-muted">Checkzy tracks spending from payday to payday, not by calendar month.</p>
      <PaydayPicker rule={rule} onChange={setRule} />
    </OnboardingPage>
  );
}
