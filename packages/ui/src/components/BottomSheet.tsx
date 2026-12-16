import * as Dialog from "@radix-ui/react-dialog";
import { useRef, type ReactNode } from "react";
import { cn } from "../cn";

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: ReactNode;
  description?: ReactNode;
  /** Beside the title, before it (e.g. a category tile). Decorative. */
  leading?: ReactNode;
  /** Beside the title, after it (e.g. the amount). */
  trailing?: ReactNode;
  children: ReactNode;
  /** Pinned under the scrolling body, e.g. the "Save category" button. */
  footer?: ReactNode;
  className?: string;
};

/**
 * Modal bottom sheet (13 Category picker) on Radix Dialog: focus is trapped and returned,
 * Escape and a tap on the scrim close it, and the page behind is inert. Controlled only,
 * so the app can also close it from the Android back button.
 */
export function BottomSheet({
  open,
  onOpenChange,
  title,
  description,
  leading,
  trailing,
  children,
  footer,
  className,
}: Props) {
  // Radix returns focus only to a Dialog.Trigger. This sheet is controlled and can be opened
  // from anywhere, so remember what had focus when it opened and give focus back on close.
  const returnFocusTo = useRef<HTMLElement | null>(null);
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-scrim data-[state=closed]:animate-fade-out data-[state=open]:animate-fade-in" />
        <Dialog.Content
          {...(description === undefined ? { "aria-describedby": undefined } : {})}
          onOpenAutoFocus={() => {
            returnFocusTo.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
          }}
          onCloseAutoFocus={(event) => {
            event.preventDefault();
            returnFocusTo.current?.focus();
          }}
          className={cn(
            "fixed inset-x-0 bottom-0 z-50 flex max-h-[92dvh] flex-col rounded-t-[1.5rem] bg-surface px-safe pb-safe text-text",
            "focus-visible:outline-none data-[state=closed]:animate-sheet-out data-[state=open]:animate-sheet-in",
            className,
          )}
        >
          <div aria-hidden="true" className="mx-auto mt-3 h-1 w-10 shrink-0 rounded-full bg-line" />
          <div className="flex items-start gap-3 px-6 pt-4 pb-3">
            {leading}
            <div className="flex min-w-0 flex-1 flex-col gap-1">
              <Dialog.Title className="font-display text-title font-bold break-words">{title}</Dialog.Title>
              {description !== undefined && (
                <Dialog.Description className="text-meta text-muted">{description}</Dialog.Description>
              )}
            </div>
            {trailing}
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto px-6 pb-4">{children}</div>
          {footer !== undefined && <div className="shrink-0 px-6 pt-2 pb-6">{footer}</div>}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
