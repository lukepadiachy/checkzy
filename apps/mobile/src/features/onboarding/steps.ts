/** The onboarding flow in order: 01 Welcome, 02 Privacy, 03 Payday, 04 First import. */
export const ONBOARDING_STEPS = [
  "/onboarding",
  "/onboarding/privacy",
  "/onboarding/payday",
  "/onboarding/first-import",
] as const;

export type OnboardingPath = (typeof ONBOARDING_STEPS)[number];

export const ONBOARDING_START: OnboardingPath = "/onboarding";

function normalise(pathname: string): string {
  return pathname.length > 1 && pathname.endsWith("/") ? pathname.slice(0, -1) : pathname;
}

export function isOnboardingPath(pathname: string): boolean {
  const path = normalise(pathname);
  return path === ONBOARDING_START || path.startsWith(`${ONBOARDING_START}/`);
}

/** Zero-based position in the flow, or -1 outside it. */
export function onboardingStepIndex(pathname: string): number {
  return ONBOARDING_STEPS.indexOf(normalise(pathname) as OnboardingPath);
}

/** The step before this one, or null on Welcome (and outside onboarding). */
export function previousOnboardingStep(pathname: string): OnboardingPath | null {
  const index = onboardingStepIndex(pathname);
  return index > 0 ? (ONBOARDING_STEPS[index - 1] ?? null) : null;
}
