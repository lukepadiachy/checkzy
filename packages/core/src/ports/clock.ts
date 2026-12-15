/** Injected so date logic (payday cycles) is testable without real time. */
export interface Clock {
  now(): Date;
}
