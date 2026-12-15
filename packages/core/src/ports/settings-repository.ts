/** Small key-value settings (payday, theme, AI mode). Values are strings; callers own the format. */
export interface SettingsRepository {
  get(key: string): Promise<string | null>;
  set(key: string, value: string): Promise<void>;
}
