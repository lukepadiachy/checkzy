/**
 * Local, typed, build-time feature flags. No remote flag SDK: it would make network
 * calls and send device context off the phone (see CLAUDE.md, "Feature flags").
 */
/**
 * Developer tools on Settings: seed fake sample data, time the queries (CHE-4).
 * On for `pnpm dev`; for a device build, `VITE_CHECKZY_DEV_TOOLS=true pnpm android:build`.
 * A standalone constant (not only `flags.devTools`) so the bundler folds `if (DEV_TOOLS)`
 * and a normal (release) build drops the tools and the sample data from the bundle.
 */
export const DEV_TOOLS: boolean = import.meta.env.DEV || __CHECKZY_DEV_TOOLS__;

export const flags = {
  /** On-device AI (summaries, LLM categorisation). CHE-11. */
  ai: false,
  /** "Ask your money" questions. v1.1, CHE-12. */
  ask: false,
  /** Developer tools (see DEV_TOOLS). */
  devTools: DEV_TOOLS,
} as const satisfies Record<string, boolean>;

export type FeatureFlag = keyof typeof flags;
