import type { PositionedText, StatementPage } from "@checkzy/core";

/** Text runs whose baselines are this close (PDF points) sit on the same printed line. */
const SAME_LINE_TOLERANCE = 2;

export interface TextLine {
  readonly y: number;
  /** Left to right. */
  readonly items: readonly PositionedText[];
}

/** Groups a page's runs into printed lines, top to bottom. */
export function toLines(page: StatementPage): TextLine[] {
  const lines: { y: number; items: PositionedText[] }[] = [];
  for (const item of [...page.items].sort((a, b) => a.y - b.y || a.x - b.x)) {
    // Sorted by y, so only the line above can be the same one.
    const line = lines.at(-1);
    if (line === undefined || item.y - line.y > SAME_LINE_TOLERANCE) lines.push({ y: item.y, items: [item] });
    else line.items.push(item);
  }
  return lines.map((line) => ({ y: line.y, items: line.items.sort((a, b) => a.x - b.x) }));
}

export function rightEdge(item: PositionedText): number {
  return item.x + item.width;
}

/** The value printed after a label on the same line ("Opening Balance:  R1 234.56"). */
export function valueAfter<T>(lines: readonly TextLine[], label: RegExp, parse: (text: string) => T | null): T | null {
  for (const { items } of lines) {
    for (const [index, item] of items.entries()) {
      const match = label.exec(item.text);
      if (match === null) continue;
      const rest = item.text.slice(match[0].length).trim();
      const inline = rest === "" ? null : parse(rest);
      if (inline !== null) return inline;
      const next = items[index + 1];
      const parsed = next === undefined ? null : parse(next.text);
      if (parsed !== null) return parsed;
    }
  }
  return null;
}
