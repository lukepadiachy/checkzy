import { dayOfMonthRule, isDayOfMonth, type PaydayRule } from "../domain/payday";
import type { SettingsRepository } from "../ports/settings-repository";

/** The settings the app needs at start-up (routing) and on Home/Settings. */
export interface AppSettings {
  /** null until the user has chosen one in onboarding. */
  readonly payday: PaydayRule | null;
  readonly onboardingComplete: boolean;
}

/** Keys in the settings table. Stored values are plain strings (see serializePaydayRule). */
export const SETTINGS_KEYS = {
  payday: "payday",
  onboardingComplete: "onboardingComplete",
  /** ISO date-time of the last backup saved (or restored from) on this phone; never backed up itself. */
  lastBackupAt: "lastBackupAt",
} as const;

const LAST_WORKING_DAY_VALUE = "last-working-day";
const DAY_PREFIX = "day:";
const TRUE = "true";

/** "day:25" or "last-working-day": readable in a database dump and stable across versions. */
export function serializePaydayRule(rule: PaydayRule): string {
  switch (rule.kind) {
    case "day-of-month":
      return `${DAY_PREFIX}${rule.day}`;
    case "last-working-day":
      return LAST_WORKING_DAY_VALUE;
    default: {
      const unhandled: never = rule;
      throw new Error(`Unhandled payday rule: ${JSON.stringify(unhandled)}`);
    }
  }
}

/** Parses a stored value. Anything unrecognised is null, so the app asks again instead of guessing. */
export function parsePaydayRule(value: string | null): PaydayRule | null {
  if (value === LAST_WORKING_DAY_VALUE) return { kind: "last-working-day" };
  if (value?.startsWith(DAY_PREFIX) !== true) return null;
  const digits = value.slice(DAY_PREFIX.length);
  if (!/^\d{1,2}$/.test(digits)) return null;
  const day = Number(digits);
  return isDayOfMonth(day) ? dayOfMonthRule(day) : null;
}

export async function loadAppSettings(settings: SettingsRepository): Promise<AppSettings> {
  const [payday, onboardingComplete] = await Promise.all([
    settings.get(SETTINGS_KEYS.payday),
    settings.get(SETTINGS_KEYS.onboardingComplete),
  ]);
  const rule = parsePaydayRule(payday);
  // Onboarding only counts as done with a usable payday; otherwise show it again.
  return { payday: rule, onboardingComplete: onboardingComplete === TRUE && rule !== null };
}

export async function savePayday(settings: SettingsRepository, rule: PaydayRule): Promise<void> {
  await settings.set(SETTINGS_KEYS.payday, serializePaydayRule(rule));
}

/**
 * Saves the payday, then marks onboarding done. In that order: if the second write fails,
 * the user simply sees onboarding again next launch, never Home without a payday.
 */
export async function completeOnboarding(settings: SettingsRepository, rule: PaydayRule): Promise<void> {
  await savePayday(settings, rule);
  await settings.set(SETTINGS_KEYS.onboardingComplete, TRUE);
}
