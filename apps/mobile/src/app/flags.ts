/**
 * Local, typed, build-time feature flags. No remote flag SDK: it would make network
 * calls and send device context off the phone (see CLAUDE.md, "Feature flags").
 */
export const flags = {
  /** On-device AI (summaries, LLM categorisation). CHE-11. */
  ai: false,
  /** "Ask your money" questions. v1.1, CHE-12. */
  ask: false,
} as const satisfies Record<string, boolean>;

export type FeatureFlag = keyof typeof flags;
