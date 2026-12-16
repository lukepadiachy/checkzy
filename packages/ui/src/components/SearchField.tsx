import type { InputHTMLAttributes } from "react";
import { cn } from "../cn";
import { SearchIcon } from "../icons";

type Props = Omit<InputHTMLAttributes<HTMLInputElement>, "type"> & {
  /** Accessible name; also shown as the placeholder unless one is given. */
  label: string;
};

/** Search box from the Transactions design: 48 dp tall, search glyph, rounded card surface. */
export function SearchField({ label, placeholder, className, ...rest }: Props) {
  return (
    <label className={cn("relative flex items-center", className)}>
      <span className="sr-only">{label}</span>
      <SearchIcon aria-hidden="true" className="pointer-events-none absolute left-4 size-5 text-muted" />
      <input
        type="search"
        enterKeyHint="search"
        autoComplete="off"
        placeholder={placeholder ?? label}
        className={cn(
          "min-h-12 w-full rounded-card border border-line bg-surface py-3 pr-4 pl-12 text-body text-text",
          "placeholder:text-muted focus-visible:border-primary focus-visible:outline-2 focus-visible:outline-primary",
        )}
        {...rest}
      />
    </label>
  );
}
