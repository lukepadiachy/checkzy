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
import { SettingsScreen } from "../features/settings/SettingsScreen";
import { SubscriptionsScreen } from "../features/subscriptions/SubscriptionsScreen";
import { TransactionDetailRoute } from "../features/transactions/TransactionDetailRoute";
import { NEEDS_CATEGORY_PATH, NeedsCategoryScreen, TransactionsScreen } from "../features/transactions/TransactionsScreen";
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

const routeTree = rootRoute.addChildren([
  createRoute({ getParentRoute: () => rootRoute, path: "/", component: HomeScreen }),
  createRoute({ getParentRoute: () => rootRoute, path: "/transactions", component: TransactionsScreen }),
  createRoute({ getParentRoute: () => rootRoute, path: NEEDS_CATEGORY_PATH, component: NeedsCategoryScreen }),
  createRoute({ getParentRoute: () => rootRoute, path: IMPORT_PATH, component: ImportRoute }),
  createRoute({ getParentRoute: () => rootRoute, path: "/transactions/$id", component: TransactionDetailRoute }),
  createRoute({ getParentRoute: () => rootRoute, path: "/subscriptions", component: SubscriptionsScreen }),
  createRoute({ getParentRoute: () => rootRoute, path: "/settings", component: SettingsScreen }),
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
