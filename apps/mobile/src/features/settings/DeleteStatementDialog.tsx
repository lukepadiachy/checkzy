import type { Statement } from "@checkzy/core";
import { Button, ConfirmDialog, IconTile, TrashIcon } from "@checkzy/ui";
import { useBackHandler } from "../../app/back-stack-context";
import type { AccountNames } from "../accounts/accounts";
import { countTransactions } from "../import/format";
import { statementLabel } from "./statement-label";

type Props = {
  statement: Statement | null;
  accounts: AccountNames;
  pending: boolean;
  onCancel: () => void;
  onConfirm: (statement: Statement) => void;
};

/** Confirms deleting one imported statement (17 Settings bin icon). */
export function DeleteStatementDialog({ statement, accounts, pending, onCancel, onConfirm }: Props) {
  useBackHandler(statement !== null, onCancel);
  return (
    <ConfirmDialog
      open={statement !== null}
      onOpenChange={(next) => {
        if (!next && !pending) onCancel();
      }}
      icon={
        <IconTile tone="danger" className="size-12 [&>svg]:size-6">
          <TrashIcon />
        </IconTile>
      }
      title="Delete this statement?"
      description={
        statement === null
          ? ""
          : `${statementLabel(statement, accounts)}: its ${countTransactions(statement.transactionCount)} leave Home, Transactions and Subscriptions. Transactions another imported statement also covers stay. Your categories, rules and subscription choices stay.`
      }
      actions={
        <>
          <Button variant="secondary" disabled={pending} onClick={onCancel}>
            Cancel
          </Button>
          <Button
            variant="destructive"
            disabled={pending}
            onClick={() => {
              if (statement !== null) onConfirm(statement);
            }}
          >
            Delete statement
          </Button>
        </>
      }
    />
  );
}
