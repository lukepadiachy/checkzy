import { createContext, useContext, useEffect, useEffectEvent } from "react";
import type { BackStack } from "./back-stack";

export const BackStackContext = createContext<BackStack | null>(null);

function useBackStack(): BackStack {
  const stack = useContext(BackStackContext);
  if (stack === null) {
    throw new Error("useBackHandler must be used inside <Providers>");
  }
  return stack;
}

/**
 * While `active`, the Android back button calls `onBack` before it touches the router.
 * Sheets and dialogs call this with their open state: useBackHandler(open, close).
 */
export function useBackHandler(active: boolean, onBack: () => void): void {
  const stack = useBackStack();
  const handleBack = useEffectEvent(onBack);
  useEffect(() => {
    if (!active) return undefined;
    return stack.push(() => {
      handleBack();
    });
  }, [active, stack]);
}
