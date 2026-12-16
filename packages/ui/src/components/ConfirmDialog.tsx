import * as Dialog from "@radix-ui/react-dialog";
import { useRef, type ReactNode } from "react";
import { cn } from "../cn";

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: ReactNode;
  /** The consequences, read out with the title. */
  description: ReactNode;
  /** Decorative tile above the title (19 Delete all data: a red bin). */
  icon?: ReactNode;
  /** Extra content under the description, e.g. a "Back up first" link. */
  children?: ReactNode;
  /** Usually Cancel then the action, side by side. */
  actions: ReactNode;
};

/** Centred confirmation (19 Delete all data) on Radix Dialog as an alertdialog: focus trapped and returned, Escape cancels. */
export function ConfirmDialog({ open, onOpenChange, title, description, icon, children, actions }: Props) {
  const returnFocusTo = useRef<HTMLElement | null>(null);
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-scrim data-[state=closed]:animate-fade-out data-[state=open]:animate-fade-in" />
        <Dialog.Content
          role="alertdialog"
          onOpenAutoFocus={() => {
            returnFocusTo.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
          }}
          onCloseAutoFocus={(event) => {
            event.preventDefault();
            returnFocusTo.current?.focus();
          }}
          className={cn(
            "fixed top-1/2 left-1/2 z-50 flex max-h-[90dvh] w-[calc(100%-2rem)] max-w-md -translate-x-1/2 -translate-y-1/2 flex-col gap-4",
            "overflow-y-auto rounded-[1.5rem] bg-surface p-6 text-text focus-visible:outline-none",
            "data-[state=closed]:animate-fade-out data-[state=open]:animate-fade-in",
          )}
        >
          {icon}
          <Dialog.Title className="font-display text-title font-bold break-words">{title}</Dialog.Title>
          <Dialog.Description className="text-body text-muted">{description}</Dialog.Description>
          {children}
          <div className="flex flex-wrap gap-3 [&>*]:min-w-[8rem] [&>*]:flex-1">{actions}</div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
