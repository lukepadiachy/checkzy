import { Outlet } from "@tanstack/react-router";
import { BottomNav } from "./BottomNav";

export function AppShell() {
  return (
    <div className="flex min-h-dvh flex-col bg-bg px-safe text-text">
      <main className="flex-1 overflow-y-auto pt-safe">
        <Outlet />
      </main>
      <BottomNav />
    </div>
  );
}
