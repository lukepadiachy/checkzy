import { BackButton, PageDots } from "@checkzy/ui";
import { useLocation, useNavigate } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { ONBOARDING_STEPS, previousOnboardingStep } from "./steps";

type Props = {
  /** Zero-based step, for the page dots. */
  step: number;
  children: ReactNode;
  /** The buttons at the bottom of the screen. */
  footer: ReactNode;
};

/** Layout of onboarding steps 02 to 04: back chevron, content, buttons and page dots at the bottom. */
export function OnboardingPage({ step, children, footer }: Props) {
  const navigate = useNavigate();
  const pathname = useLocation({ select: (location) => location.pathname });
  // Same rule as the Android back button (app/back-button.ts): the previous step, replacing the entry.
  const previous = previousOnboardingStep(pathname);
  return (
    <main className="flex flex-1 flex-col gap-6 px-safe pt-safe pb-safe">
      <div className="flex flex-1 flex-col gap-4 px-6 pt-4">
        <BackButton
          label="Back"
          onClick={() => {
            if (previous !== null) void navigate({ to: previous, replace: true });
          }}
        />
        {children}
      </div>
      <div className="flex flex-col gap-4 px-6 pb-6">
        {footer}
        <PageDots count={ONBOARDING_STEPS.length} current={step} />
      </div>
    </main>
  );
}
