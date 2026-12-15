import { HomeIcon, ListIcon, RecurringIcon, SettingsIcon, type IconComponent } from "@checkzy/ui";
import { Link } from "@tanstack/react-router";

type Tab = {
  to: "/" | "/transactions" | "/subscriptions" | "/settings";
  label: string;
  /**
   * The label with soft hyphens (U+00AD) at syllable breaks. Invisible normally; at the
   * largest font sizes the label breaks there with a hyphen instead of mid-syllable.
   * (Android WebView has no hyphenation dictionary, so CSS hyphens:auto does nothing.)
   */
  visibleLabel: string;
  Icon: IconComponent;
};

const TABS: readonly Tab[] = [
  { to: "/", label: "Home", visibleLabel: "Home", Icon: HomeIcon },
  { to: "/transactions", label: "Transactions", visibleLabel: "Trans\u00ADactions", Icon: ListIcon },
  { to: "/subscriptions", label: "Subscriptions", visibleLabel: "Sub\u00ADscrip\u00ADtions", Icon: RecurringIcon },
  { to: "/settings", label: "Settings", visibleLabel: "Set\u00ADtings", Icon: SettingsIcon },
];

/**
 * Bottom navigation (tokens board "Bottom nav"). The active tab gets the teal pill and
 * aria-current="page"; a tab stays active on its child screens (Transactions on a detail).
 * Labels wrap at soft hyphens at large font sizes rather than being cut off.
 */
export function BottomNav() {
  return (
    <nav aria-label="Main" className="sticky bottom-0 z-30 border-t border-line bg-surface px-safe pb-safe">
      <ul className="grid grid-cols-4">
        {TABS.map(({ to, label, visibleLabel, Icon }) => (
          <li key={to} className="flex">
            <Link
              to={to}
              aria-label={label}
              activeOptions={{ exact: to === "/" }}
              className="group flex min-h-16 flex-1 flex-col items-center justify-start gap-1 pt-2 pb-2 text-center text-caption font-medium tracking-tight text-muted focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary"
              activeProps={{ className: "font-bold text-primary", "aria-current": "page" }}
            >
              <span className="flex h-8 w-16 shrink-0 items-center justify-center rounded-full group-aria-[current=page]:bg-primary-soft">
                <Icon aria-hidden="true" className="size-6" />
              </span>
              <span aria-hidden="true" className="max-w-full [overflow-wrap:anywhere]">
                {visibleLabel}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
