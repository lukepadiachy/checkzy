import {
  completeOnboarding,
  cycleFor,
  loadAppSettings,
  savePayday,
  type AppSettings,
  type PaydayCycle,
  type PaydayRule,
  type SettingsRepository,
} from "@checkzy/core";
import { queryOptions, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useContainer } from "./container-context";
import { useToday } from "./today";

/*
 * App settings (payday, onboarding done) as one cached query. The router's start-up gate reads
 * it with queryClient.query, so the settings are read once per launch; writes update the cache.
 */

export const appSettingsKey = ["app-settings"] as const;

export function appSettingsQuery(settings: SettingsRepository) {
  return queryOptions({
    queryKey: appSettingsKey,
    queryFn: () => loadAppSettings(settings),
    // Only this app writes these values, and every write updates the cache below.
    staleTime: Number.POSITIVE_INFINITY,
  });
}

export function useAppSettings() {
  const { settings } = useContainer();
  return useQuery(appSettingsQuery(settings));
}

/** Saves the payday chosen on 03 Payday (onboarding is finished on 04 First import). */
export function useSavePayday() {
  const { settings } = useContainer();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (rule: PaydayRule) => savePayday(settings, rule),
    onSuccess: (_result, payday) => {
      queryClient.setQueryData<AppSettings>(appSettingsKey, (old) => ({
        onboardingComplete: old?.onboardingComplete ?? false,
        payday,
      }));
    },
  });
}

export function useCompleteOnboarding() {
  const { settings } = useContainer();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payday: PaydayRule) => completeOnboarding(settings, payday),
    onSuccess: (_result, payday) => {
      queryClient.setQueryData<AppSettings>(appSettingsKey, { payday, onboardingComplete: true });
    },
  });
}

/** The payday cycle today falls in, by the phone's own calendar (SAST); moves on at payday. */
export function useCycle(rule: PaydayRule | null): PaydayCycle | null {
  const today = useToday();
  return rule === null ? null : cycleFor(rule, today);
}
