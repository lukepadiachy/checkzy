import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";

type Tab = {
  to: "/" | "/transactions" | "/subscriptions" | "/settings";
  label: string;
  icon: ReactNode;
};

const ICON_PROPS = {
  width: 24,
  height: 24,
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 2,
  strokeLinecap: "round",
  strokeLinejoin: "round",
  "aria-hidden": true,
} as const;

const TABS: readonly Tab[] = [
  {
    to: "/",
    label: "Home",
    icon: (
      <svg {...ICON_PROPS}>
        <path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z" />
      </svg>
    ),
  },
  {
    to: "/transactions",
    label: "Transactions",
    icon: (
      <svg {...ICON_PROPS}>
        <path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01" />
      </svg>
    ),
  },
  {
    to: "/subscriptions",
    label: "Subscriptions",
    icon: (
      <svg {...ICON_PROPS}>
        <path d="m17 2 4 4-4 4M3 11V9a3 3 0 0 1 3-3h15M7 22l-4-4 4-4M21 13v2a3 3 0 0 1-3 3H3" />
      </svg>
    ),
  },
  {
    to: "/settings",
    label: "Settings",
    icon: (
      <svg {...ICON_PROPS}>
        <path d="M4 21v-7M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3M1 14h6M9 8h6M17 16h6" />
      </svg>
    ),
  },
];

export function BottomNav() {
  return (
    <nav aria-label="Main" className="sticky bottom-0 border-t border-line bg-surface pb-safe">
      <ul className="grid grid-cols-4">
        {TABS.map((tab) => (
          <li key={tab.to}>
            <Link
              to={tab.to}
              activeOptions={{ exact: true }}
              className="group flex min-h-14 flex-col items-center justify-center gap-1 py-2 text-meta text-muted focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-primary"
              activeProps={{ className: "font-semibold text-primary", "aria-current": "page" }}
            >
              <span className="flex h-8 w-14 items-center justify-center rounded-full group-aria-[current=page]:bg-primary-soft">
                {tab.icon}
              </span>
              {tab.label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
