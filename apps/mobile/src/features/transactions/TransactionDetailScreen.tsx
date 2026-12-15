import { Amount, Button, Card, ScreenHeader } from "@checkzy/ui";
import { useCanGoBack, useRouter } from "@tanstack/react-router";
import { useState } from "react";
import { useContainer } from "../../app/container-context";
import { findCategory } from "./categories";
import { CategorySheet } from "./CategorySheet";
import { formatDay } from "./format-day";
import { useSetCategory, useTransaction } from "./queries";
import { TransactionRowTile } from "./TransactionRowTile";

/**
 * 12 Transaction detail (shell): the stored transaction and its category, which can be
 * changed and is saved to the on-device database. CHE-8 completes this screen.
 */
export function TransactionDetailScreen({ id }: { id: string }) {
  const router = useRouter();
  const canGoBack = useCanGoBack();
  const { clock } = useContainer();
  const query = useTransaction(id);
  const setCategory = useSetCategory(id);
  const [sheetOpen, setSheetOpen] = useState(false);

  function goBack() {
    if (canGoBack) router.history.back();
    else void router.navigate({ to: "/transactions" });
  }

  if (query.isPending) {
    return (
      <div className="flex flex-col">
        <ScreenHeader title="Transaction" onBack={goBack} backLabel="Back to Transactions" />
        <p role="status" className="px-4 text-body text-muted">
          Loading…
        </p>
      </div>
    );
  }

  if (query.isError) {
    return (
      <div className="flex flex-col">
        <ScreenHeader title="Transaction" onBack={goBack} backLabel="Back to Transactions" />
        <Card tone="callout" role="alert" className="mx-4 flex flex-col items-start gap-3 p-4">
          <p className="text-heading font-bold">Could not load this transaction</p>
          <Button variant="secondary" fullWidth={false} onClick={() => void query.refetch()}>
            Try again
          </Button>
        </Card>
      </div>
    );
  }

  const transaction = query.data;
  if (transaction === null) {
    return (
      <div className="flex flex-col">
        <ScreenHeader title="Transaction not found" onBack={goBack} backLabel="Back to Transactions" />
        <p className="px-4 text-body text-muted">This transaction does not exist any more.</p>
      </div>
    );
  }

  const categoryLabel = findCategory(transaction.categoryId)?.label;
  return (
    <div className="flex flex-col">
      <ScreenHeader title={transaction.description} onBack={goBack} backLabel="Back to Transactions" />
      <div className="flex flex-col gap-4 px-4">
        <Card className="flex items-center gap-3 p-4">
          <TransactionRowTile category={transaction.categoryId} />
          <p className="min-w-0 flex-1 text-meta text-muted">{formatDay(transaction.date, clock.now())}</p>
          <Amount cents={transaction.amount.cents} className="text-title" />
        </Card>

        <section aria-labelledby="statement-label" className="flex flex-col gap-2">
          <h2 id="statement-label" className="text-caption font-bold tracking-wide text-muted uppercase">
            On your statement
          </h2>
          <p className="rounded-control bg-line/60 px-4 py-3 font-mono text-meta break-words text-text">
            {transaction.description}
          </p>
        </section>

        <Card className="flex flex-wrap items-center gap-3 p-4">
          <div className="flex min-w-0 flex-1 flex-col">
            <span className="text-caption font-bold tracking-wide text-muted uppercase">Category</span>
            <span className={categoryLabel ? "text-heading font-bold" : "text-heading font-bold text-on-amber-soft"}>
              {categoryLabel ?? "Needs a category"}
            </span>
          </div>
          <Button
            variant="tonal"
            fullWidth={false}
            aria-label="Change category"
            disabled={setCategory.isPending}
            onClick={() => {
              setSheetOpen(true);
            }}
          >
            Change
          </Button>
        </Card>
        {setCategory.isError ? (
          <p role="alert" className="px-1 text-body text-danger">
            Could not save the category. Try again.
          </p>
        ) : null}
      </div>

      <CategorySheet
        open={sheetOpen}
        onOpenChange={setSheetOpen}
        merchant={transaction.description}
        cents={transaction.amount.cents}
        current={transaction.categoryId}
        onSave={(categoryId) => {
          setCategory.mutate(categoryId);
        }}
      />
    </div>
  );
}
