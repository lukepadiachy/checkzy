// Shared Vitest preset. Packages merge it with mergeConfig() and override what they need.
import { defineConfig } from "vitest/config";

export const vitestPreset = defineConfig({
  test: {
    include: ["src/**/*.test.{ts,tsx}"],
    environment: "node",
    restoreMocks: true,
  },
});
