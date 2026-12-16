import type { DefaultCategoryId } from "@checkzy/core";

/** Lower case, "&" as "and", everything that is not a letter or digit as a single space. */
export function normalise(text: string): string {
  return text
    .toLowerCase()
    .replaceAll("&", " and ")
    .replaceAll("'", "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

export interface PhraseMatcher {
  /** The category of the longest phrase found as whole words in `text`, or null. */
  match(text: string): DefaultCategoryId | null;
}

/** Whole-word phrase lookup; the longest phrase wins, ties go to the category listed first. */
export function createPhraseMatcher(dictionary: Readonly<Record<DefaultCategoryId, readonly string[]>>): PhraseMatcher {
  const phrases = (Object.entries(dictionary) as [DefaultCategoryId, readonly string[]][])
    .flatMap(([categoryId, list]) => list.map((phrase) => ({ phrase: ` ${normalise(phrase)} `, categoryId })))
    .filter(({ phrase }) => phrase.trim() !== "")
    // Stable sort: longest first, dictionary order within a length.
    .sort((a, b) => b.phrase.length - a.phrase.length);

  return {
    match(text) {
      const padded = ` ${normalise(text)} `;
      return phrases.find(({ phrase }) => padded.includes(phrase))?.categoryId ?? null;
    },
  };
}
