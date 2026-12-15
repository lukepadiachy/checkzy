import { Outlet } from "@tanstack/react-router";
import { BottomNav } from "./BottomNav";

/** The main app: tab screens with the bottom nav. Onboarding has its own layout without it. */
export function AppShell() {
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
