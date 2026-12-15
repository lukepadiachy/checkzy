import type { SVGProps } from "react";

/**
 * The Checkzy mark (magnifying glass with an amber tick), the same paths as the app icon and
 * splash (android/.../values/icon_paths.xml). The glass takes currentColor.
 */
export function CheckzyMark(props: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="30 30 46 46" fill="none" aria-hidden="true" focusable="false" {...props}>
      <circle cx="49" cy="49" r="15" stroke="currentColor" strokeWidth="5" />
      <path
        d="M41.5 49.5l5 5 9.5-10"
        stroke="var(--ck-amber)"
        strokeWidth="5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path d="M61 61l10 10" stroke="currentColor" strokeWidth="6" strokeLinecap="round" />
    </svg>
  );
}
