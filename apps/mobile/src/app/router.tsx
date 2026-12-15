import {
  createRootRoute,
  createRoute,
  createRouter,
  type RouterHistory,
} from "@tanstack/react-router";
import { HomeScreen } from "../features/home/HomeScreen";
import { SettingsScreen } from "../features/settings/SettingsScreen";
import { SubscriptionsScreen } from "../features/subscriptions/SubscriptionsScreen";
import { TransactionDetailRoute } from "../features/transactions/TransactionDetailRoute";
import { TransactionsScreen } from "../features/transactions/TransactionsScreen";
import { AppShell } from "./AppShell";

const rootRoute = createRootRoute({ component: AppShell });

const transactionDetailRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/transactions/$id",
  component: TransactionDetailRoute,
});

const routeTree = rootRoute.addChildren([
  createRoute({ getParentRoute: () => rootRoute, path: "/", component: HomeScreen }),
  createRoute({ getParentRoute: () => rootRoute, path: "/transactions", component: TransactionsScreen }),
  transactionDetailRoute,
  createRoute({ getParentRoute: () => rootRoute, path: "/subscriptions", component: SubscriptionsScreen }),
  createRoute({ getParentRoute: () => rootRoute, path: "/settings", component: SettingsScreen }),
]);

export function createAppRouter(history?: RouterHistory) {
  return createRouter({
    routeTree,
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
