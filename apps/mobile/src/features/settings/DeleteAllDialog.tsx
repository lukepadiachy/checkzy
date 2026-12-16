import { Button, ConfirmDialog, IconTile, ShieldIcon, TrashIcon } from "@checkzy/ui";
import { useBackHandler } from "../../app/back-stack-context";
import { useDataCounts, useDeleteAllData } from "./queries";
import { deleteAllSummary } from "./settings-text";

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** "Back up first": closes this and starts the backup flow. */
  onBackUpFirst: () => void;
};

/** 19 Delete all data: what goes, that it can't be undone, Cancel / Delete everything. */
export function DeleteAllDialog({ open, onOpenChange, onBackUpFirst }: Props) {
  const counts = useDataCounts();
  const deleteAll = useDeleteAllData();
  useBackHandler(open, () => {
    onOpenChange(false);
  });
  return (
    <ConfirmDialog
      open={open}
      onOpenChange={(next) => {
        if (!deleteAll.isPending) onOpenChange(next);
      }}
      icon={
        <IconTile tone="danger" className="size-12 [&>svg]:size-6">
          <TrashIcon />
        </IconTile>
      }
      title="Delete all Checkzy data?"
      description={counts.data === undefined ? "This removes everything Checkzy keeps on this phone. It can't be undone, because we don't have a copy." : deleteAllSummary(counts.data)}
      actions={
        <>
          <Button
            variant="secondary"
            disabled={deleteAll.isPending}
            onClick={() => {
              onOpenChange(false);
            }}
          >
            Cancel
          </Button>
          <Button
            variant="destructive"
            disabled={deleteAll.isPending}
            onClick={() => {
              deleteAll.mutate();
            }}
          >
            {deleteAll.isPending ? "Deleting…" : "Delete everything"}
          </Button>
        </>
      }
    >
      <button
        type="button"
        onClick={onBackUpFirst}
        disabled={deleteAll.isPending}
        className="-mx-2 flex min-h-12 items-center gap-2 self-start rounded-control px-2 text-heading font-bold text-primary focus-visible:outline-2 focus-visible:outline-primary"
      >
        <ShieldIcon aria-hidden="true" className="size-5" />
        Back up first
      </button>
      {deleteAll.isError ? (
        <p role="alert" className="text-meta text-danger">
          Couldn't delete everything. Try again.
        </p>
      ) : null}
    </ConfirmDialog>
  );
}
