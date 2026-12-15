/** Something that can consume an Android back press, e.g. "close this sheet". */
export type BackHandler = () => void;

/**
 * Last-in, first-out registry of open overlays (sheets, dialogs). The Android back button
 * asks the top one to close before the router is touched. Pure TypeScript, so the
 * priority rules are unit-tested without React or Capacitor.
 */
export interface BackStack {
  /** Registers a handler on top of the stack. Returns the function that removes it. */
  push: (handler: BackHandler) => () => void;
  /** Runs the top handler, if any. Returns whether a handler consumed the press. */
  handleBack: () => boolean;
  readonly size: number;
}

export function createBackStack(): BackStack {
  const handlers: BackHandler[] = [];
  return {
    push(handler) {
      // Wrap so pushing the same function twice still gives two independent entries.
      const entry: BackHandler = () => {
        handler();
      };
      handlers.push(entry);
      return () => {
        const index = handlers.lastIndexOf(entry);
        if (index >= 0) handlers.splice(index, 1);
      };
    },
    handleBack() {
      const top = handlers.at(-1);
      if (top === undefined) return false;
      top();
      return true;
    },
    get size() {
      return handlers.length;
    },
  };
}
