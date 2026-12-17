import type { IsoDate } from "@checkzy/core";
import { Button, Card, StatementIcon, UploadIcon } from "@checkzy/ui";
import { statementEndsText } from "./home-text";

type Props = { readonly end: IsoDate; readonly today: IsoDate; readonly onImport: () => void };

/** CHE-14: the newest statement ends before this cycle's data could; same amber card as the CHE-10 backup reminder. */
export function StaleStatementHint({ end, today, onImport }: Props) {
  return (
    <Card tone="callout" role="region" aria-labelledby="stale-statement-title" className="flex flex-col gap-3 p-4">
      <div className="flex items-start gap-3">
        <StatementIcon aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-on-amber-soft" />
        <div className="flex min-w-0 flex-col gap-0.5">
          <p id="stale-statement-title" className="text-heading font-bold break-words">
            {statementEndsText(end, today)}
          </p>
          <p className="text-meta break-words text-muted">Import a newer one for this cycle's full picture.</p>
        </div>
      </div>
      <Button onClick={onImport}>
        <UploadIcon aria-hidden="true" className="size-5" />
        Import statement
      </Button>
    </Card>
  );
}
