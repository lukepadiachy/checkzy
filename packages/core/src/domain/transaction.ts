import type { Money } from "./money";

/** ISO calendar date, e.g. "2026-11-25". Statements have no time zone, so neither do we. */
export type IsoDate = string;

export type CategoryId = string;

/** How a transaction got its category: the built-in rules, on-device AI (CHE-11) or the user. */
export const CATEGORY_SOURCES = ["rule", "ai", "user"] as const;
export type CategorySource = (typeof CATEGORY_SOURCES)[number];

export function isCategorySource(value: unknown): value is CategorySource {
  return CATEGORY_SOURCES.some((source) => source === value);
}

/** A category and where it came from. */
export interface Categorisation {
  readonly categoryId: CategoryId;
  readonly source: CategorySource;
}

/** A row as read from a statement, before categorisation or storage. */
export interface RawTransaction {
  readonly date: IsoDate;
  readonly description: string;
  readonly amount: Money;
  readonly balance: Money | null;
}

export interface Transaction extends RawTransaction {
  readonly id: string;
  readonly categoryId: CategoryId | null;
  /** null exactly when `categoryId` is null. */
  readonly categorySource: CategorySource | null;
  /** The imported statement this row came from; null for rows not tied to a statement. */
  readonly statementId: string | null;
}
