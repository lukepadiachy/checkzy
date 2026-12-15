/** Output is untrusted: callers validate it before use. A no-op implementation must be valid (AI off). */
export interface LlmService {
  isAvailable(): Promise<boolean>;
  generate(prompt: string): Promise<string>;
}
