import {
  DEFAULT_PAYDAY_DAY,
  dayOfMonthRule,
  FIRST_DAY_OF_MONTH,
  LAST_DAY_OF_MONTH,
  LAST_WORKING_DAY,
  type PaydayRule,
} from "@checkzy/core";
import { CalendarIcon, cn, formatCycleRange } from "@checkzy/ui";
import { useState, type ReactNode } from "react";
import { useCycle } from "../../app/app-settings";
import { ordinal } from "./payday-text";

const DAYS = Array.from({ length: LAST_DAY_OF_MONTH - FIRST_DAY_OF_MONTH + 1 }, (_, index) => index + FIRST_DAY_OF_MONTH);

type Props = {
  rule: PaydayRule;
  onChange: (rule: PaydayRule) => void;
};

/** The payday choice of 03 Payday, shared with Settings: a day grid, the two kinds of payday and the cycle it gives. */
export function PaydayPicker({ rule, onChange }: Props) {
  // The grid keeps its day while "last working day" is chosen, so switching back restores it.
  const [day, setDay] = useState(rule.kind === "day-of-month" ? rule.day : DEFAULT_PAYDAY_DAY);
  const cycle = useCycle(rule);

  const chooseDay = (chosen: number) => {
    setDay(chosen);
    onChange(dayOfMonthRule(chosen));
  };

  return (
    <>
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
          {`On the ${ordinal(day)} of each month`}
        </PaydayOption>
        <PaydayOption
          checked={rule.kind === "last-working-day"}
          onSelect={() => {
            onChange(LAST_WORKING_DAY);
          }}
        >
          Last working day of the month
        </PaydayOption>
      </fieldset>

      {cycle !== null && (
        <p aria-live="polite" className="flex items-center gap-3 rounded-control bg-primary-soft px-4 py-3 text-body text-primary">
          <CalendarIcon aria-hidden="true" className="size-5 shrink-0" />
          <span>
            Your cycle: <strong className="font-bold text-text">{formatCycleRange(cycle.start, cycle.end)}</strong>
          </span>
        </p>
      )}
    </>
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
      <input type="radio" name="payday-kind" checked={checked} onChange={onSelect} className="size-5 shrink-0 accent-primary" />
      <span>{children}</span>
    </label>
  );
}
