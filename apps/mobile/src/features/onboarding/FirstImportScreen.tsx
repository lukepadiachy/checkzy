import { DEFAULT_PAYDAY_RULE } from "@checkzy/core";
import { Button, Card, SparklesIcon, UploadIcon } from "@checkzy/ui";
import { useNavigate } from "@tanstack/react-router";
import { useState, type ReactNode } from "react";
import { useAppSettings, useCompleteOnboarding } from "../../app/app-settings";
import { HOME_PATH } from "../../app/paths";
import { toPickedStatementFile, useStartImport, useStatementPicker } from "../import/statement-picker";
import { OnboardingPage } from "./OnboardingPage";

const STEPS: readonly { title: string; detail: ReactNode }[] = [
  { title: "Open your bank's app", detail: <>In the Capitec app, tap <strong className="font-bold text-text">Transact</strong></> },
  { title: "Choose your account", detail: <>Then tap <strong className="font-bold text-text">Statements</strong></> },
  {
    title: "Pick a date range",
    detail: (
      <>
        Tap <strong className="font-bold text-text">Download</strong> to save the PDF
      </>
    ),
  },
];

/**
 * 04 First import. "Choose PDF" finishes onboarding and shows the import (06 Importing);
 * "Skip for now" finishes onboarding and lands on Home.
 */
export function FirstImportScreen() {
  const navigate = useNavigate();
  const settings = useAppSettings();
  const completeOnboarding = useCompleteOnboarding();
  const startImport = useStartImport();
  const [failed, setFailed] = useState(false);
  const payday = settings.data?.payday ?? DEFAULT_PAYDAY_RULE;

  const finish = async (file?: File) => {
    setFailed(false);
    try {
      await completeOnboarding.mutateAsync(payday);
      if (file !== undefined) await startImport(toPickedStatementFile(file), { replace: true });
      else await navigate({ to: HOME_PATH, replace: true });
    } catch (error) {
      console.error("Could not finish onboarding", error);
      setFailed(true);
    }
  };
  const picker = useStatementPicker((file) => {
    void finish(file);
  });
  const busy = completeOnboarding.isPending;

  return (
    <OnboardingPage
      step={3}
      footer={
        <>
          {failed && (
            <p role="alert" className="text-meta text-danger">
              Something went wrong saving your setup. Try again.
            </p>
          )}
          {picker.input}
          <Button disabled={busy} onClick={picker.open}>
            <UploadIcon aria-hidden="true" className="size-5" />
            Choose PDF
          </Button>
          <Button
            variant="text"
            disabled={busy}
            onClick={() => {
              void finish();
            }}
          >
            Skip for now
          </Button>
        </>
      }
    >
      <h1 className="font-display text-title font-bold">Add your first statement</h1>
      <p className="text-body text-muted">Download it in the Capitec or FNB app, then pick it here.</p>
      <ol className="flex flex-col gap-3">
        {STEPS.map(({ title, detail }, index) => (
          <li key={title}>
            <Card className="flex items-center gap-4 p-4">
              <span
                aria-hidden="true"
                className="inline-flex size-8 shrink-0 items-center justify-center rounded-full bg-primary font-display text-heading font-bold text-on-primary"
              >
                {index + 1}
              </span>
              <span className="flex flex-col">
                <span className="text-heading font-bold">{title}</span>
                <span className="text-meta text-muted">{detail}</span>
              </span>
            </Card>
          </li>
        ))}
      </ol>
      <Card tone="callout" className="flex items-start gap-3 border-0 p-4">
        <SparklesIcon aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-on-amber-soft" />
        <p className="text-meta text-on-amber-soft">
          <strong className="font-bold">Tip:</strong> choose 3 months. That's how Checkzy spots debit orders and
          subscriptions with confidence.
        </p>
      </Card>
    </OnboardingPage>
  );
}
