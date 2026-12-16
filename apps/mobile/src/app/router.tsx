import type { QueryClient } from "@tanstack/react-query";
import {
  createRootRouteWithContext,
  createRoute,
  createRouter,
  redirect,
  type RouterHistory,
} from "@tanstack/react-router";
import { HomeScreen } from "../features/home/HomeScreen";
import { ImportRoute } from "../features/import/ImportRoute";
import { IMPORT_PATH } from "../features/import/statement-picker";
import { FirstImportScreen } from "../features/onboarding/FirstImportScreen";
import { OnboardingLayout } from "../features/onboarding/OnboardingLayout";
import { PaydayScreen } from "../features/onboarding/PaydayScreen";
import { PrivacyScreen } from "../features/onboarding/PrivacyScreen";
import { isOnboardingPath, ONBOARDING_START } from "../features/onboarding/steps";
import { WelcomeScreen } from "../features/onboarding/WelcomeScreen";
import { PaydaySettingsScreen } from "../features/settings/PaydaySettingsScreen";
import { SettingsScreen } from "../features/settings/SettingsScreen";
import { SubscriptionDetailRoute } from "../features/subscriptions/SubscriptionDetailRoute";
import { SubscriptionsScreen } from "../features/subscriptions/SubscriptionsScreen";
import { TransactionDetailRoute } from "../features/transactions/TransactionDetailRoute";
import { TransactionsScreen } from "../features/transactions/TransactionsScreen";
import { NEEDS_CATEGORY, validateTransactionsSearch } from "../features/transactions/transactions-search";
import { appSettingsQuery } from "./app-settings";
import type { Container } from "./container";
import { HOME_PATH } from "./paths";
import { RootLayout, RootError } from "./RootLayout";

export interface RouterContext {
  readonly queryClient: QueryClient;
  readonly container: Container;
}

const rootRoute = createRootRouteWithContext<RouterContext>()({
  /**
   * Start-up gate: first launch goes to onboarding, later launches straight to Home. Nothing
   * renders until this resolves (the splash stays up), so the wrong screen never flashes.
   */
  beforeLoad: async ({ context, location }) => {
    const { onboardingComplete } = await context.queryClient.query({
      ...appSettingsQuery(context.container.settings),
      staleTime: "static",
    });
    const inOnboarding = isOnboardingPath(location.pathname);
    // A statement shared before onboarding is finished still imports; onboarding follows.
    const importing = location.pathname === IMPORT_PATH;
    if (!onboardingComplete && !inOnboarding && !importing) {
      // eslint-disable-next-line @typescript-eslint/only-throw-error -- TanStack Router's redirect protocol
      throw redirect({ to: ONBOARDING_START, replace: true });
    }
    if (onboardingComplete && inOnboarding) {
      // eslint-disable-next-line @typescript-eslint/only-throw-error -- TanStack Router's redirect protocol
      throw redirect({ to: HOME_PATH, replace: true });
    }
  },
  component: RootLayout,
  errorComponent: RootError,
});

const onboardingRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/onboarding",
  component: OnboardingLayout,
});

/** The list; its children (a transaction's detail sheet) render over it, so it keeps its place. */
const transactionsRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/transactions",
  validateSearch: validateTransactionsSearch,
  component: TransactionsScreen,
});

const routeTree = rootRoute.addChildren([
  createRoute({ getParentRoute: () => rootRoute, path: "/", component: HomeScreen }),
  transactionsRoute.addChildren([
    // The CHE-6 "Needs a category" link (and any saved deep link) now opens the list with that chip on.
    createRoute({
      getParentRoute: () => transactionsRoute,
      path: "/needs-category",
      beforeLoad: () => {
        // eslint-disable-next-line @typescript-eslint/only-throw-error -- TanStack Router's redirect protocol
        throw redirect({ to: "/transactions", search: { filter: NEEDS_CATEGORY }, replace: true });
      },
    }),
    createRoute({ getParentRoute: () => transactionsRoute, path: "/$id", component: TransactionDetailRoute }),
  ]),
  createRoute({ getParentRoute: () => rootRoute, path: IMPORT_PATH, component: ImportRoute }),
  createRoute({ getParentRoute: () => rootRoute, path: "/subscriptions", component: SubscriptionsScreen }),
  // A full page (not a sheet): reminders deep-link straight to it.
  createRoute({ getParentRoute: () => rootRoute, path: "/subscriptions/$id", component: SubscriptionDetailRoute }),
  createRoute({ getParentRoute: () => rootRoute, path: "/settings", component: SettingsScreen }),
  createRoute({ getParentRoute: () => rootRoute, path: "/settings/payday", component: PaydaySettingsScreen }),
  onboardingRoute.addChildren([
    createRoute({ getParentRoute: () => onboardingRoute, path: "/", component: WelcomeScreen }),
    createRoute({ getParentRoute: () => onboardingRoute, path: "/privacy", component: PrivacyScreen }),
    createRoute({ getParentRoute: () => onboardingRoute, path: "/payday", component: PaydayScreen }),
    createRoute({ getParentRoute: () => onboardingRoute, path: "/first-import", component: FirstImportScreen }),
  ]),
]);

export function createAppRouter(context: RouterContext, history?: RouterHistory) {
  return createRouter({
    routeTree,
    context,
    // The document scrolls (not an inner div), so going back to a list restores where it was.
    scrollRestoration: true,
    ...(history ? { history } : {}),
  });
}

export type AppRouter = ReturnType<typeof createAppRouter>;

declare module "@tanstack/react-router" {
  interface Register {
    router: AppRouter;
  }
}
