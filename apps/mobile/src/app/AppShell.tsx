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

  return (
    <div className="flex min-h-dvh flex-col bg-bg px-safe text-text">
      <main className="flex-1 overflow-y-auto pt-safe">
        <Outlet />
      </main>
      <BottomNav />
    </div>
  );
}
