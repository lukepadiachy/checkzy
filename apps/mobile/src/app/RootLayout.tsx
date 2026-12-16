import { Button } from "@checkzy/ui";
import { Outlet, useLocation, useRouter, type ErrorComponentProps } from "@tanstack/react-router";
import { useEffect } from "react";
import { IMPORT_PATH } from "../features/import/statement-picker";
import { isOnboardingPath } from "../features/onboarding/steps";
import { AppShell } from "./AppShell";
import { hideLaunchSplash } from "./launch-splash";
import { ReminderIntake } from "./ReminderIntake";
import { ShareIntake } from "./ShareIntake";

/**
 * Renders only after the start-up gate (router.tsx) has read the settings and picked the first
 * screen, so the launch splash covers the database open and nothing flashes in between.
 * Onboarding brings its own full-screen layout; every other screen sits in the tab shell.
 */
export function RootLayout() {
  const pathname = useLocation({ select: (location) => location.pathname });
  useEffect(() => {
    // First screen is on screen: drop the launch splash now rather than waiting for
    // the 2 s auto-hide. If this fails, the auto-hide still removes it.
    hideLaunchSplash().catch((error: unknown) => {
      console.error("Could not hide the launch splash", error);
    });
  }, []);
  // Onboarding and the import flow are full screen; every other screen sits in the tab shell.
  const fullScreen = isOnboardingPath(pathname) || pathname === IMPORT_PATH;
  return (
    <>
      <ShareIntake />
      <ReminderIntake />
      {fullScreen ? <Outlet /> : <AppShell />}
    </>
  );
}

/** The settings could not be read at start-up (e.g. the database failed to open). */
export function RootError({ reset }: ErrorComponentProps) {
  const router = useRouter();
  useEffect(() => {
    hideLaunchSplash().catch((error: unknown) => {
      console.error("Could not hide the launch splash", error);
    });
  }, []);
  return (
    <main className="flex min-h-dvh flex-col justify-center gap-4 bg-bg px-6 pt-safe pb-safe text-text">
      <div role="alert" className="flex flex-col gap-2">
        <h1 className="font-display text-title font-bold">Checkzy couldn't start</h1>
        <p className="text-body text-muted">Your data is safe on your phone. Try again, or restart the app.</p>
      </div>
      <Button
        onClick={() => {
          reset();
          void router.invalidate();
        }}
      >
        Try again
      </Button>
    </main>
  );
}
