import {
  setSubscriptionReminder,
  setSubscriptionStatus,
  syncReminders,
  type SubscriptionActionDeps,
  type SubscriptionStatus,
} from "@checkzy/core";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useCallback } from "react";
import { useContainer } from "../../app/container-context";
import { transactionKeys } from "../transactions/queries";

/** Under transactionKeys.all: an import or a category change refreshes subscriptions too. */
export const subscriptionKeys = {
  all: [...transactionKeys.all, "subscriptions"] as const,
  overview: () => [...subscriptionKeys.all, "overview"] as const,
  detail: (id: string) => [...subscriptionKeys.all, "detail", id] as const,
  reminderPermission: () => ["reminder-permission"] as const,
};

export function useSubscriptionOverview() {
  const { subscriptions } = useContainer();
  return useQuery({ queryKey: subscriptionKeys.overview(), queryFn: () => subscriptions.overview() });
}

export function useSubscription(id: string) {
  const { subscriptions } = useContainer();
  return useQuery({ queryKey: subscriptionKeys.detail(id), queryFn: () => subscriptions.find(id) });
}

/** Whether this device can show reminders at all (false in the browser). */
export function useReminderPermission() {
  const { reminders } = useContainer();
  return useQuery({ queryKey: subscriptionKeys.reminderPermission(), queryFn: () => reminders.permission() });
}

function useActionDeps(): SubscriptionActionDeps {
  const { subscriptions, subscriptionStates, reminders, clock } = useContainer();
  return { subscriptions, states: subscriptionStates, reminders, clock };
}

function useRefresh() {
  const queryClient = useQueryClient();
  // Home's callout and totals read the same choices, so refresh everything under transactions.
  return () => queryClient.invalidateQueries({ queryKey: transactionKeys.all });
}

/** Mark as cancelled, Ignore and Restore. */
export function useSetSubscriptionStatus(id: string) {
  const deps = useActionDeps();
  const refresh = useRefresh();
  return useMutation({
    mutationFn: (status: SubscriptionStatus) => setSubscriptionStatus(deps, id, status),
    onSuccess: refresh,
  });
}

/** The reminder toggle; resolves to what happened so the screen can explain a refusal. */
export function useSetSubscriptionReminder(id: string) {
  const deps = useActionDeps();
  const refresh = useRefresh();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (on: boolean) => setSubscriptionReminder(deps, id, on),
    onSettled: () => queryClient.invalidateQueries({ queryKey: subscriptionKeys.reminderPermission() }),
    onSuccess: refresh,
  });
}

/** Reschedules every reminder from the latest data (after an import, at start-up). Failures are logged, never shown. */
export function useSyncReminders(): () => void {
  const deps = useActionDeps();
  const { subscriptions, states, reminders, clock } = deps;
  return useCallback(() => {
    syncReminders({ subscriptions, states, reminders, clock }).catch((error: unknown) => {
      console.error("Could not reschedule reminders", error);
    });
  }, [subscriptions, states, reminders, clock]);
}
