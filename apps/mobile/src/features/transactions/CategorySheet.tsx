import { BottomSheet, Button, cn, formatRand } from "@checkzy/ui";
import { useId, type SubmitEvent } from "react";
import { useBackHandler } from "../../app/back-stack-context";
import { CATEGORIES, isCategoryId, type CategoryId } from "./categories";

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  merchant: string;
  cents: number;
  current: CategoryId | null;
  onSave: (category: CategoryId) => void;
};

/**
 * 13 Category picker. A native radio group in a form, so arrow keys, TalkBack and the
 * selection state come for free; the sheet remounts on every open, which resets the choice.
 */
export function CategorySheet({ open, onOpenChange, merchant, cents, current, onSave }: Props) {
  const formId = useId();
  useBackHandler(open, () => {
    onOpenChange(false);
  });

  function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const chosen = new FormData(event.currentTarget).get("category");
    if (isCategoryId(chosen)) onSave(chosen);
    onOpenChange(false);
  }

  return (
    <BottomSheet
      open={open}
      onOpenChange={onOpenChange}
      title="Choose a category"
      description={`for ${merchant} · ${formatRand(cents)}`}
      footer={
        <Button type="submit" form={formId}>
          Save category
        </Button>
      }
    >
      <form id={formId} onSubmit={handleSubmit}>
        <fieldset>
          <legend className="sr-only">Category</legend>
          <div className="grid grid-cols-3 gap-2">
            {CATEGORIES.map(({ id, label, Icon }) => (
              <label
                key={id}
                className={cn(
                  "flex min-h-20 cursor-pointer flex-col items-center justify-center gap-1.5 rounded-control border-2 border-line bg-surface px-1 py-2",
                  "text-center text-meta font-semibold text-text [overflow-wrap:anywhere]",
                  "has-checked:border-primary has-checked:bg-primary-soft has-checked:[&>svg]:text-primary",
                  "has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-primary",
                )}
              >
                <input type="radio" name="category" value={id} defaultChecked={id === current} className="sr-only" />
                <Icon aria-hidden="true" className="size-6 shrink-0 text-text" />
                {label}
              </label>
            ))}
          </div>
        </fieldset>
      </form>
    </BottomSheet>
  );
}
