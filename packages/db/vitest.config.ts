import { vitestPreset } from "@checkzy/config/vitest";
import { defineConfig, mergeConfig } from "vitest/config";

export default mergeConfig(
  vitestPreset,
  defineConfig({
    // node:sqlite (the test database) prints an ExperimentalWarning on Node 22.
    test: { execArgv: ["--disable-warning=ExperimentalWarning"] },
  }),
);
