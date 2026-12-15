import { describe, expect, it } from "vitest";
import { dayOfMonthRule, LAST_WORKING_DAY } from "../domain/payday";
import type { SettingsRepository } from "../ports/settings-repository";
import {
  completeOnboarding,
  loadAppSettings,
  parsePaydayRule,
  savePayday,
  serializePaydayRule,
  SETTINGS_KEYS,
} from "./app-settings";

function inMemorySettings(initial: Record<string, string> = {}): SettingsRepository & { values: Map<string, string> } {
  const values = new Map(Object.entries(initial));
  return {
    values,
    get: (key) => Promise.resolve(values.get(key) ?? null),
    set: (key, value) => {
      values.set(key, value);
      return Promise.resolve();
    },
  };
}

describe("payday rule storage format", () => {
  it.each([
    [dayOfMonthRule(25), "day:25"],
    [dayOfMonthRule(1), "day:1"],
    [LAST_WORKING_DAY, "last-working-day"],
  ])("round-trips %o as %s", (rule, stored) => {
    expect(serializePaydayRule(rule)).toBe(stored);
    expect(parsePaydayRule(stored)).toEqual(rule);
  });

  it.each([null, "", "day:", "day:0", "day:32", "day:2.5", "day:-1", "25", "varies"])(
    "treats %o as no payday",
    (stored) => {
      expect(parsePaydayRule(stored)).toBeNull();
    },
  );
});

describe("app settings", () => {
  it("is a first launch when nothing is stored", async () => {
    expect(await loadAppSettings(inMemorySettings())).toEqual({ payday: null, onboardingComplete: false });
  });

  it("remembers a finished onboarding and its payday", async () => {
    const settings = inMemorySettings();

    await completeOnboarding(settings, dayOfMonthRule(25));

    expect(settings.values.get(SETTINGS_KEYS.payday)).toBe("day:25");
    expect(await loadAppSettings(settings)).toEqual({ payday: dayOfMonthRule(25), onboardingComplete: true });
  });

  it("keeps a payday chosen mid-onboarding without finishing it", async () => {
    const settings = inMemorySettings();

    await savePayday(settings, LAST_WORKING_DAY);

    expect(await loadAppSettings(settings)).toEqual({ payday: LAST_WORKING_DAY, onboardingComplete: false });
  });

  it("asks again when the stored payday is unreadable", async () => {
    const settings = inMemorySettings({ payday: "garbage", onboardingComplete: "true" });

    expect(await loadAppSettings(settings)).toEqual({ payday: null, onboardingComplete: false });
  });

  it("does not mark onboarding complete when saving the payday fails", async () => {
    const settings = inMemorySettings();
    const failing: SettingsRepository = {
      get: (key) => settings.get(key),
      set: (key, value) => (key === SETTINGS_KEYS.payday ? Promise.reject(new Error("disk full")) : settings.set(key, value)),
    };

    await expect(completeOnboarding(failing, dayOfMonthRule(25))).rejects.toThrow("disk full");
    expect(settings.values.has(SETTINGS_KEYS.onboardingComplete)).toBe(false);
  });
});
