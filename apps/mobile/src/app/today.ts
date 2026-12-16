import { App } from "@capacitor/app";
import { Capacitor, type PluginListenerHandle } from "@capacitor/core";
import { localIsoDate, type Clock, type IsoDate } from "@checkzy/core";
import { useEffect, useState } from "react";
import { useContainer } from "./container-context";

/** A second past midnight, so the timer never fires a moment before the date changes. */
const MIDNIGHT_MARGIN_MS = 1_000;

/** Milliseconds from `now` until just after the next local midnight. */
export function msUntilNextMidnight(now: Date): number {
  const next = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  return next.getTime() - now.getTime() + MIDNIGHT_MARGIN_MS;
}

/**
 * Calls `check` whenever the date may have changed: the app comes back (Capacitor resume,
 * or the page becoming visible) and at each local midnight. Returns a stop function.
 */
export function watchForNewDay(clock: Clock, check: () => void): () => void {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const scheduleMidnight = () => {
    clearTimeout(timer);
    timer = setTimeout(() => {
      check();
      scheduleMidnight();
    }, msUntilNextMidnight(clock.now()));
  };
  const onWake = () => {
    check();
    // Timers pause while the phone sleeps; plan the next midnight from the real time again.
    scheduleMidnight();
  };
  const onVisibility = () => {
    if (document.visibilityState === "visible") onWake();
  };

  document.addEventListener("visibilitychange", onVisibility);
  let resume: Promise<PluginListenerHandle> | undefined;
  if (Capacitor.isNativePlatform()) resume = App.addListener("resume", onWake);
  scheduleMidnight();

  return () => {
    clearTimeout(timer);
    document.removeEventListener("visibilitychange", onVisibility);
    void resume?.then((handle) => handle.remove());
  };
}

/** Today's date on the phone, kept current across resume and midnight (not only on mount). */
export function useToday(): IsoDate {
  const { clock } = useContainer();
  const [today, setToday] = useState(() => localIsoDate(clock.now()));
  useEffect(() => {
    // setState with the same string is a no-op, so only a real date change re-renders.
    const check = () => {
      setToday(localIsoDate(clock.now()));
    };
    check();
    return watchForNewDay(clock, check);
  }, [clock]);
  return today;
}
