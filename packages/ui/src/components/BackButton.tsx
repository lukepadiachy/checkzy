import { ChevronLeft } from "lucide-react";
import { cn } from "../cn";

type Props = {
  onClick: () => void;
  /** Accessible name, e.g. "Back to Transactions". */
  label?: string;
  className?: string;
};

/** The 48 dp back chevron used by ScreenHeader and the onboarding screens. */
export function BackButton({ onClick, label = "Back", className }: Props) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      className={cn(
        "-ml-2 inline-flex size-12 items-center justify-center rounded-full text-text active:bg-primary-soft focus-visible:outline-2 focus-visible:outline-primary",
        className,
      )}
    >
      <ChevronLeft aria-hidden="true" className="size-6" />
    </button>
  );
}
