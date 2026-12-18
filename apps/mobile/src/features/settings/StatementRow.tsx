import type { Statement } from "@checkzy/core";
import { ListRow, StatementIcon, TrashIcon } from "@checkzy/ui";
import type { AccountNames } from "../accounts/accounts";
import { countTransactions } from "../import/format";
import { statementLabel } from "./statement-label";

type Props = { statement: Statement; accounts: AccountNames; onDelete: (statement: Statement) => void };

/** One imported statement with its bin button (48 dp, labelled with the statement). */
export function StatementRow({ statement, accounts, onDelete }: Props) {
  const label = statementLabel(statement, accounts);
  return (
    <ListRow
      leading={<StatementIcon aria-hidden="true" className="size-5 shrink-0 text-muted" />}
      title={label}
      subtitle={countTransactions(statement.transactionCount)}
      trailing={
        <button
          type="button"
          aria-label={`Delete ${label} statement`}
          onClick={() => {
            onDelete(statement);
          }}
          className="-mr-3 flex size-12 items-center justify-center rounded-control text-muted focus-visible:outline-2 focus-visible:outline-primary active:bg-danger-soft"
        >
          <TrashIcon aria-hidden="true" className="size-5" />
        </button>
      }
    />
  );
}
