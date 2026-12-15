// @vitest-environment node
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

/**
 * WCAG 2.2 AA contrast for every text/background token pair the components use,
 * in both themes. Parses styles.css so the check can never drift from the real tokens.
 */
const css = readFileSync(new URL("./styles.css", import.meta.url), "utf8");

function tokensIn(block: string): Record<string, string> {
  const tokens: Record<string, string> = {};
  for (const match of block.matchAll(/--ck-([a-z-]+):\s*(#[0-9a-f]{6});/gi)) {
    const [, name, hex] = match;
    if (name !== undefined && hex !== undefined) tokens[name] = hex;
  }
  return tokens;
}

function blockAfter(selector: string): string {
  const start = css.indexOf(selector);
  if (start < 0) throw new Error(`styles.css has no ${selector} block`);
  return css.slice(start, css.indexOf("}", start));
}

const light = tokensIn(blockAfter(":root {"));
const dark = tokensIn(blockAfter(':root[data-theme="dark"] {'));
const darkMedia = tokensIn(blockAfter(':root:not([data-theme="light"]) {'));

function luminance(hex: string): number {
  const channels = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  const [r = 0, g = 0, b = 0] = channels.map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number];
  return (hi + 0.05) / (lo + 0.05);
}

const NORMAL_TEXT = 4.5;
const NON_TEXT = 3;

// [foreground, background, minimum ratio]
const PAIRS: readonly (readonly [string, string, number])[] = [
  ["text", "bg", NORMAL_TEXT],
  ["text", "surface", NORMAL_TEXT],
  ["muted", "bg", NORMAL_TEXT],
  ["muted", "surface", NORMAL_TEXT],
  ["primary", "bg", NORMAL_TEXT],
  ["primary", "surface", NORMAL_TEXT],
  ["primary", "primary-soft", NORMAL_TEXT],
  ["on-primary", "primary", NORMAL_TEXT],
  ["on-amber", "amber", NORMAL_TEXT],
  ["on-amber-soft", "amber-soft", NORMAL_TEXT],
  ["on-amber-soft", "surface", NORMAL_TEXT],
  ["text", "amber-soft", NORMAL_TEXT],
  ["muted", "amber-soft", NORMAL_TEXT],
  ["danger", "surface", NORMAL_TEXT],
  ["danger", "danger-soft", NORMAL_TEXT],
  ["on-danger", "danger", NORMAL_TEXT],
  ["muted", "line", NORMAL_TEXT],
  ["muted", "primary-soft", NORMAL_TEXT],
  // 01 Welcome: white text on the brand teal and on its chips.
  ["on-brand", "brand", NORMAL_TEXT],
  ["on-brand", "brand-deep", NORMAL_TEXT],
  // Focus rings and selected borders are non-text UI (WCAG 1.4.11).
  ["primary", "surface", NON_TEXT],
];

describe.each([
  ["light", light],
  ["dark", dark],
])("%s theme tokens", (_theme, tokens) => {
  it.each(PAIRS)("%s on %s meets %d:1", (fg, bg, minimum) => {
    const foreground = tokens[fg];
    const background = tokens[bg];
    expect(foreground, `missing --ck-${fg}`).toBeDefined();
    expect(background, `missing --ck-${bg}`).toBeDefined();
    expect(contrast(foreground ?? "", background ?? "")).toBeGreaterThanOrEqual(minimum);
  });
});

describe("theme consistency", () => {
  it("defines the same dark tokens for the system setting and the forced dark theme", () => {
    expect(darkMedia).toEqual(dark);
  });

  it("keeps bg equal to the native window/splash colours (CHE-13), so launch never flashes", () => {
    expect(light["bg"]).toBe("#f6f7f5");
    expect(dark["bg"]).toBe("#0b1514");
  });
});
