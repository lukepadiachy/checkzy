import { Button, CheckzyMark, PageDots } from "@checkzy/ui";
import { useNavigate } from "@tanstack/react-router";
import { ONBOARDING_STEPS } from "./steps";

const PROMISES = ["No bank login", "Stays on your phone", "Free"] as const;

/** 01 Welcome: full-bleed brand teal, the first screen on first launch. */
export function WelcomeScreen() {
  const navigate = useNavigate();
  return (
    <main className="relative isolate flex flex-1 flex-col overflow-hidden bg-brand px-safe pt-safe pb-safe text-on-brand">
      <BackdropGlass />
      <div className="flex items-center gap-2 px-6 pt-6">
        <CheckzyMark className="size-8 text-on-brand" />
        <span className="font-display text-title font-bold tracking-tight">Checkzy</span>
      </div>
      <div className="flex flex-1 flex-col justify-end gap-5 px-6 pt-10 pb-6">
        <h1 className="font-display text-money-xl font-bold tracking-tight">Check where your money goes.</h1>
        <p className="text-body">
          Drop in your bank statement. Checkzy finds the debit orders and subscriptions quietly draining you, and
          tracks every rand from payday to payday.
        </p>
        <ul aria-label="Why Checkzy" className="flex flex-wrap gap-2">
          {PROMISES.map((promise) => (
            <li key={promise} className="rounded-full bg-brand-deep px-3 py-1.5 text-caption font-semibold">
              {promise}
            </li>
          ))}
        </ul>
      </div>
      <div className="flex flex-col gap-4 px-6 pb-6">
        <Button
          variant="highlight"
          onClick={() => {
            void navigate({ to: "/onboarding/privacy" });
          }}
        >
          Get started
        </Button>
        <PageDots count={ONBOARDING_STEPS.length} current={0} tone="on-brand" />
      </div>
    </main>
  );
}

/** The big faint magnifying glass behind the headline (decorative). */
function BackdropGlass() {
  return (
    <svg
      aria-hidden="true"
      focusable="false"
      viewBox="0 0 300 300"
      className="pointer-events-none absolute top-[13%] -right-[14%] -z-10 w-[88%] text-on-brand opacity-10"
      fill="none"
    >
      <circle cx="130" cy="130" r="105" stroke="currentColor" strokeWidth="34" />
      <path d="M215 215l40 40" stroke="currentColor" strokeWidth="34" strokeLinecap="round" />
    </svg>
  );
}
