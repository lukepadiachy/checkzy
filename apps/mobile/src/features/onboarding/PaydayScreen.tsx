import {
  DEFAULT_PAYDAY_DAY,
  DEFAULT_PAYDAY_RULE,
  dayOfMonthRule,
  FIRST_DAY_OF_MONTH,
  LAST_DAY_OF_MONTH,
  LAST_WORKING_DAY,
  type PaydayRule,
} from "@checkzy/core";
import { Button, CalendarIcon, cn, formatCycleRange } from "@checkzy/ui";
import { useNavigate } from "@tanstack/react-router";
import { useState, type ReactNode } from "react";
import { useAppSettings, useCycle, useSavePayday } from "../../app/app-settings";
import { ordinal } from "../payday/payday-text";
import { OnboardingPage } from "./OnboardingPage";

const DAYS = Array.from({ length: LAST_DAY_OF_MONTH - FIRST_DAY_OF_MONTH + 1 }, (_, index) => index + FIRST_DAY_OF_MONTH);

/** 03 Payday: pick a day of the month (25th by default) or the last working day. */
export function PaydayScreen() {
  const navigate = useNavigate();
  const settings = useAppSettings();
  const savePayday = useSavePayday();
  // Coming back from 04 shows what was chosen; a first visit starts on the 25th.
  const saved = settings.data?.payday ?? DEFAULT_PAYDAY_RULE;
  const [rule, setRule] = useState<PaydayRule>(saved);
  // The grid keeps its day while "last working day" is chosen, so switching back restores it.
  const [day, setDay] = useState(saved.kind === "day-of-month" ? saved.day : DEFAULT_PAYDAY_DAY);
  const cycle = useCycle(rule);

  const chooseDay = (chosen: number) => {
    setDay(chosen);
    setRule(dayOfMonthRule(chosen));
  };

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

      <fieldset className="flex flex-col gap-2">
        <legend className="mb-2 text-caption font-bold tracking-wide text-muted uppercase">Day of the month</legend>
        <div className="grid grid-cols-7 gap-1.5">
          {DAYS.map((value) => {
            const checked = rule.kind === "day-of-month" && rule.day === value;
            return (
              <label
                key={value}
                className={cn(
                  "flex min-h-12 cursor-pointer items-center justify-center rounded-control border text-heading font-bold",
                  "has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-primary",
                  checked ? "border-primary bg-primary text-on-primary" : "border-line bg-surface text-text",
                )}
              >
                <input
                  type="radio"
                  name="payday-day"
                  value={value}
                  checked={checked}
                  onChange={() => {
                    chooseDay(value);
                  }}
                  className="sr-only"
                />
                {value}
              </label>
            );
          })}
        </div>
      </fieldset>

      <fieldset className="flex flex-col gap-2">
        <legend className="sr-only">How your payday works</legend>
        <PaydayOption
          checked={rule.kind === "day-of-month"}
          onSelect={() => {
            chooseDay(day);
          }}
        >
          On the {ordinal(day)} of each month
        </PaydayOption>
        <PaydayOption
          checked={rule.kind === "last-working-day"}
          onSelect={() => {
            setRule(LAST_WORKING_DAY);
          }}
        >
          Last working day of the month
        </PaydayOption>
      </fieldset>

      {cycle !== null && (
        <p
          aria-live="polite"
          className="flex items-center gap-3 rounded-control bg-primary-soft px-4 py-3 text-body text-primary"
        >
          <CalendarIcon aria-hidden="true" className="size-5 shrink-0" />
          <span>
            Your cycle: <strong className="font-bold text-text">{formatCycleRange(cycle.start, cycle.end)}</strong>
          </span>
        </p>
      )}
    </OnboardingPage>
  );
}

type OptionProps = { checked: boolean; onSelect: () => void; children: ReactNode };

function PaydayOption({ checked, onSelect, children }: OptionProps) {
  return (
    <label
      className={cn(
        "flex min-h-12 cursor-pointer items-center gap-3 rounded-control border bg-surface px-4 py-3 text-body",
        "has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-primary",
        checked ? "border-primary" : "border-line",
      )}
    >
      <input
        type="radio"
        name="payday-kind"
        checked={checked}
        onChange={onSelect}
        className="size-5 shrink-0 accent-primary"
      />
      <span>{children}</span>
    </label>
  );
}
