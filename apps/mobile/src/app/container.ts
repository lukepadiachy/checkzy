import type { Clock } from "@checkzy/core";

/**
 * Composition root: the ONLY module that knows concrete adapters. Features get ports
 * from here (via useContainer), and tests build a container with fakes instead.
 * Adapters arrive with their tickets: db (CHE-4), parsers (CHE-6), ai (CHE-11).
 */
export interface Container {
  readonly clock: Clock;
}

const systemClock: Clock = { now: () => new Date() };

export function createContainer(overrides: Partial<Container> = {}): Container {
  return { clock: systemClock, ...overrides };
}
