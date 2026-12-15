import { Amount, Button, Card, ScreenHeader } from "@checkzy/ui";
import { useCanGoBack, useRouter } from "@tanstack/react-router";
import { useState } from "react";
import { findCategory, type CategoryId } from "./categories";
import { CategorySheet } from "./CategorySheet";
import { findSampleTransaction } from "./sample-transactions";
import { TransactionRowTile } from "./TransactionRowTile";

/**
 * Shell placeholder for a transaction (content from 12 Transaction detail), so the back
 * button can be shown: sheet closes first, then back to the list. Real data in CHE-8;
 * the category change is kept in memory only.
 */
export function TransactionDetailScreen({ id }: { id: string }) {
  const router = useRouter();
  const canGoBack = useCanGoBack();
  const transaction = findSampleTransaction(id);
  const [category, setCategory] = useState<CategoryId | null>(transaction?.category ?? null);
  const [sheetOpen, setSheetOpen] = useState(false);

  function goBack() {
    if (canGoBack) router.history.back();
    else void router.navigate({ to: "/transactions" });
  }

  if (transaction === undefined) {
    return (
      <div className="flex flex-col">
        <ScreenHeader title="Transaction not found" onBack={goBack} backLabel="Back to Transactions" />
        <p className="px-4 text-body text-muted">This transaction does not exist any more.</p>
      </div>
    );
  }

  const categoryLabel = findCategory(category)?.label;
  return (
    <div className="flex flex-col">
      <ScreenHeader title={transaction.merchant} onBack={goBack} backLabel="Back to Transactions" />
      <div className="flex flex-col gap-4 px-4">
        <Card className="flex items-center gap-3 p-4">
          <TransactionRowTile category={category} />
          <p className="min-w-0 flex-1 text-meta text-muted">
            {transaction.day} · {transaction.time}
          </p>
          <Amount cents={transaction.cents} className="text-title" />
        </Card>

        <section aria-labelledby="statement-label" className="flex flex-col gap-2">
          <h2 id="statement-label" className="text-caption font-bold tracking-wide text-muted uppercase">
            On your statement
          </h2>
          <p className="rounded-control bg-line/60 px-4 py-3 font-mono text-meta break-words text-text">
            {transaction.statementText}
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
            onClick={() => {
              setSheetOpen(true);
            }}
          >
            Change
          </Button>
        </Card>
      </div>

      <CategorySheet
        open={sheetOpen}
        onOpenChange={setSheetOpen}
        merchant={transaction.merchant}
        cents={transaction.cents}
        current={category}
        onSave={setCategory}
      />
    </div>
  );
}
