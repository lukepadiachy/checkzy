import { Slot, Slottable } from "@radix-ui/react-slot";
import type { HTMLAttributes, ReactNode } from "react";
import { cn } from "../cn";

type Props = Omit<HTMLAttributes<HTMLElement>, "title"> & {
  /** Usually an IconTile. */
  leading?: ReactNode;
  title: ReactNode;
  subtitle?: ReactNode;
  /** Usually an Amount. */
  trailing?: ReactNode;
  /**
   * Render the row as its single child (a router link or a button) instead of a div,
   * so the whole row is one 48 dp+ touch target. The row's content goes inside it.
   */
  asChild?: boolean;
};

/**
 * Merchant/transaction row from the tokens board. Text wraps instead of truncating so
 * nothing is cut off at large font sizes; the trailing amount never wraps.
 */
export function ListRow({ leading, title, subtitle, trailing, asChild = false, className, children, ...rest }: Props) {
  const Root = asChild ? Slot : "div";
  return (
    <Root
      className={cn(
        "flex min-h-16 w-full items-center gap-3 px-4 py-3 text-left",
        "focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary",
        asChild && "active:bg-primary-soft/60",
        className,
      )}
      {...rest}
    >
      <Slottable>{children}</Slottable>
      {leading}
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="text-heading font-semibold break-words text-text">{title}</span>
        {subtitle !== undefined && <span className="text-meta break-words text-muted">{subtitle}</span>}
      </span>
      {trailing !== undefined && <span className="shrink-0 text-heading">{trailing}</span>}
    </Root>
  );
}

type RowListProps = HTMLAttributes<HTMLUListElement>;

/** A list of rows inside a card, with inset dividers between them (as in the designs). */
export function RowList({ className, ...rest }: RowListProps) {
  return (
    <ul
      className={cn(
        "[&>li]:relative [&>li+li]:before:absolute [&>li+li]:before:inset-x-4 [&>li+li]:before:top-0",
        "[&>li+li]:before:h-px [&>li+li]:before:bg-line [&>li+li]:before:content-['']",
        className,
      )}
      {...rest}
    />
  );
}
