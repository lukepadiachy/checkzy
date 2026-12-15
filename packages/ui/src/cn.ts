/** Joins class names, skipping falsy parts. Tiny on purpose: no clsx dependency for one join. */
export function cn(...parts: readonly (string | false | null | undefined)[]): string {
  return parts.filter(Boolean).join(" ");
}
