import { Outlet } from "@tanstack/react-router";

/** Full-screen onboarding (01 to 04): no bottom nav. Each step draws its own background. */
export function OnboardingLayout() {
  return (
    <div className="flex min-h-dvh flex-col bg-bg text-text">
      <Outlet />
    </div>
  );
}
