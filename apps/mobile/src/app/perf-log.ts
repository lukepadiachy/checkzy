import { useEffect, useRef, useState } from "react";
import { DEV_TOOLS } from "./flags";

export type PerfEntry = { readonly name: string; readonly ms: number };

/*
 * Dev builds only (flags.devTools): a few timings the developer tools show, because logcat
 * logging is off in every build (capacitor.config.ts). In other builds these do nothing.
 */
const entries: PerfEntry[] = [];

export function recordTiming(name: string, ms: number): void {
  if (!DEV_TOOLS) return;
  entries.push({ name, ms });
}

export function perfEntries(): readonly PerfEntry[] {
  return entries;
}

/** Records, once per mount, how long a screen took from mounting until `ready`. */
export function useTimeToReady(name: string, ready: boolean): void {
  // Lazy initial state: read the clock once, on the first render.
  const [mountedAt] = useState(() => performance.now());
  const recorded = useRef(false);
  useEffect(() => {
    if (!ready || recorded.current) return;
    recorded.current = true;
    recordTiming(name, performance.now() - mountedAt);
  }, [name, ready, mountedAt]);
}
