/** Length is what makes a passphrase strong (NIST SP 800-63B); 12+ with PBKDF2 600k keeps offline guessing slow. */
export const MIN_PASSPHRASE_LENGTH = 12;
/** Guards against pasting a whole document into the field. */
export const MAX_PASSPHRASE_LENGTH = 1024;

const graphemes = new Intl.Segmenter(undefined, { granularity: "grapheme" });

export type PassphraseProblem = "too-short" | "too-long" | "one-character" | "mismatch";

/** The rule the form states: at least 12 characters, not one character repeated, typed the same twice. */
export function checkNewPassphrase(passphrase: string, confirmation: string): PassphraseProblem | null {
  // Counted in graphemes, so an emoji or an accented letter is one character, as the user sees it.
  const characters = Array.from(graphemes.segment(passphrase), ({ segment }) => segment);
  if (characters.length < MIN_PASSPHRASE_LENGTH) return "too-short";
  if (characters.length > MAX_PASSPHRASE_LENGTH) return "too-long";
  if (new Set(characters).size === 1) return "one-character";
  if (passphrase !== confirmation) return "mismatch";
  return null;
}
