import { describe, expect, it, vi } from "vitest";
import { hideLaunchSplash } from "./launch-splash";

describe("hideLaunchSplash", () => {
  it("hides the native splash on Android", async () => {
    const splash = { hide: vi.fn(() => Promise.resolve()) };

    await hideLaunchSplash(true, splash);

    expect(splash.hide).toHaveBeenCalledOnce();
  });

  it("does nothing in the browser, which has no splash", async () => {
    const splash = { hide: vi.fn(() => Promise.resolve()) };

    await hideLaunchSplash(false, splash);

    expect(splash.hide).not.toHaveBeenCalled();
  });

  it("reports a failed hide to the caller instead of swallowing it", async () => {
    const splash = { hide: vi.fn(() => Promise.reject(new Error("bridge down"))) };

    await expect(hideLaunchSplash(true, splash)).rejects.toThrow("bridge down");
  });
});
