import { Outlet } from "@tanstack/react-router";
import { useEffect } from "react";
import { BottomNav } from "./BottomNav";
import { hideLaunchSplash } from "./launch-splash";

export function AppShell() {
  useEffect(() => {
    // First screen is on screen: drop the launch splash now rather than waiting for
    // the 2 s auto-hide. If this fails, the auto-hide still removes it.
    hideLaunchSplash().catch((error: unknown) => {
      console.error("Could not hide the launch splash", error);
    });
  }, []);

  // The window scrolls (not <main>) so TanStack Router's scroll restoration keeps a
  // list's position when coming back from a detail screen. The nav sticks to the bottom.
  return (
    <div className="flex min-h-dvh flex-col bg-bg text-text">
      {/* Edge-to-edge: the status bar is transparent, so give scrolled content a backdrop. */}
      <div aria-hidden="true" className="fixed inset-x-0 top-0 z-30 h-safe-top bg-bg" />
      <main className="flex flex-1 flex-col px-safe pt-safe pb-6">
        <Outlet />
      </main>
      <BottomNav />
    </div>
  );
}
