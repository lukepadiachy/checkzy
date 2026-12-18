import type { CategorySource, Transaction } from "@checkzy/core";
import { Amount, BottomSheet, Button, Card, CheckIcon, ListIcon, SparklesIcon, Switch, type IconComponent } from "@checkzy/ui";
import { useCanGoBack, useRouter } from "@tanstack/react-router";
import { useState, type ReactNode } from "react";
import { useBackHandler } from "../../app/back-stack-context";
import { useContainer } from "../../app/container-context";
import { useAccountNames } from "../accounts/accounts";
import { findCategory } from "./categories";
import { CategorySheet } from "./CategorySheet";
import { displayName } from "./display-name";
import { formatFullDay } from "./format-day";
import { OwnTransferBadge } from "./OwnTransferBadge";
import { useApplyToMerchant, useChangeCategory, useMerchantRuleStatus, useOwnTransfers, useTransaction } from "./queries";
import { TransactionRowTile } from "./TransactionRowTile";

/** Back to the list underneath (keeping its filter and scroll), or to the list when opened from a deep link. */
function useCloseDetail(): () => void {
  const router = useRouter();
  const canGoBack = useCanGoBack();
  return () => {
    if (canGoBack) router.history.back();
    else void router.navigate({ to: "/transactions", replace: true });
  };
}

/** 12 Transaction detail, as a sheet over 11 Transactions. */
export function TransactionDetailSheet({ id }: { id: string }) {
  const close = useCloseDetail();
  const query = useTransaction(id);
  useBackHandler(true, close);

  const onOpenChange = (open: boolean) => {
    if (!open) close();
  };
  const done = <Button onClick={close}>Done</Button>;

  if (query.isPending) {
    return (
      <BottomSheet open onOpenChange={onOpenChange} title="Transaction" footer={done}>
        <p role="status" className="text-body text-muted">
          Loading…
        </p>
      </BottomSheet>
    );
  }
  if (query.isError) {
    return (
      <BottomSheet open onOpenChange={onOpenChange} title="Transaction" footer={done}>
        <div role="alert" className="flex flex-col items-start gap-3">
          <p className="text-heading font-bold">Could not load this transaction</p>
          <Button variant="secondary" fullWidth={false} onClick={() => void query.refetch()}>
            Try again
          </Button>
        </div>
      </BottomSheet>
    );
  }
  if (query.data === null) {
    return (
      <BottomSheet open onOpenChange={onOpenChange} title="Transaction not found" footer={done}>
        <p className="text-body text-muted">This transaction does not exist any more.</p>
      </BottomSheet>
    );
  }
  return <Detail transaction={query.data} onOpenChange={onOpenChange} footer={done} />;
}

type DetailProps = {
  transaction: Transaction;
  onOpenChange: (open: boolean) => void;
  footer: ReactNode;
};

function Detail({ transaction, onOpenChange, footer }: DetailProps) {
  const { merchants } = useContainer();
  const [pickerOpen, setPickerOpen] = useState(false);
  const changeCategory = useChangeCategory(transaction.id);
  const name = displayName(transaction.description, merchants);
  const categoryLabel = findCategory(transaction.categoryId)?.label;
  const accounts = useAccountNames();
  const account = accounts.several ? accounts.nameOfStatement(transaction.statementId) : null;

  return (
    <BottomSheet
      open
      onOpenChange={onOpenChange}
      title={name}
      // Statements give a date but no time, so no time is shown.
      description={`${formatFullDay(transaction.date)}${account === null ? "" : ` · ${account}`}`}
      leading={<TransactionRowTile category={transaction.categoryId} />}
      trailing={<Amount cents={transaction.amount.cents} className="pt-1 text-title" />}
      footer={footer}
    >
      <div className="flex flex-col gap-4">
        <section aria-labelledby="statement-line" className="flex flex-col gap-2">
          <h3 id="statement-line" className="text-caption font-bold tracking-wide text-muted uppercase">
            On your statement
          </h3>
          <p className="rounded-control bg-line/60 px-4 py-3 font-mono text-meta break-words text-text">{transaction.description}</p>
        </section>

        <OwnTransferNote transaction={transaction} />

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
            disabled={changeCategory.isPending}
            onClick={() => {
              setPickerOpen(true);
            }}
          >
            Change
          </Button>
        </Card>

        <CategorisedBy source={transaction.categorySource} />
        <ApplyToMerchant transaction={transaction} />

        {changeCategory.isError ? (
          <p role="alert" className="text-body text-danger">
            Could not save the category. Try again.
          </p>
        ) : null}
      </div>

      <CategorySheet
        open={pickerOpen}
        onOpenChange={setPickerOpen}
        merchant={name}
        cents={transaction.amount.cents}
        current={transaction.categoryId}
        onSave={(categoryId) => {
          changeCategory.mutate(categoryId);
        }}
      />
    </BottomSheet>
  );
}

/** Says Home leaves this row out, and how to undo a wrong match; nothing for any other row. */
function OwnTransferNote({ transaction }: { transaction: Transaction }) {
  const accounts = useAccountNames();
  const match = useOwnTransfers().data?.get(transaction.id);
  if (match === undefined) return null;
  const other = accounts.nameOf(match.otherAccountId) ?? "other";
  const moneyOut = transaction.amount.cents < 0;
  return (
    <div className="flex flex-col items-start gap-1.5">
      <OwnTransferBadge />
      <p className="text-meta text-muted">
        {moneyOut ? `Moved to your ${other} account, so it isn't counted as spending.` : `Moved from your ${other} account, so it isn't counted as income.`}{" "}
        {/* Transfers and Savings are the categories that match (core's own-transfers.ts). */}
        Not right? Change the category to anything except Transfers or Savings.
      </p>
    </div>
  );
}

const SOURCES: Record<CategorySource, { label: string; Icon: IconComponent }> = {
  rule: { label: "rule", Icon: ListIcon },
  ai: { label: "on-device AI", Icon: SparklesIcon },
  user: { label: "you", Icon: CheckIcon },
};

/** "Categorised by rule / on-device AI / you"; nothing while the row needs a category. */
function CategorisedBy({ source }: { source: CategorySource | null }) {
  if (source === null) return null;
  const { label, Icon } = SOURCES[source];
  return (
    <p className="flex items-center gap-2 text-meta text-muted">
      <Icon aria-hidden="true" className="size-4 shrink-0 text-primary" />
      <span>
        Categorised by <strong className="font-bold text-text">{label}</strong>
      </span>
    </p>
  );
}

function countLabel(count: number): string {
  return `${String(count)} ${count === 1 ? "transaction" : "transactions"}, now and in future imports`;
}

/** "Apply to all <merchant> transactions": on makes a rule for this and future imports; off removes it. */
function ApplyToMerchant({ transaction }: { transaction: Transaction }) {
  const status = useMerchantRuleStatus(transaction);
  const apply = useApplyToMerchant(transaction.id);
  if (status.data === undefined || status.data === null) return null;
  const { merchantName, transactionCount, rule } = status.data;
  const needsCategory = transaction.categoryId === null;
  return (
    <div className="flex flex-col gap-1">
      <Switch
        checked={rule !== null}
        disabled={needsCategory || apply.isPending}
        onCheckedChange={(on) => {
          apply.mutate(on);
        }}
        label={`Apply to all ${merchantName} transactions`}
        description={needsCategory ? "Choose a category first" : countLabel(transactionCount)}
      />
      {apply.isError ? (
        <p role="alert" className="text-body text-danger">
          Could not apply this to all {merchantName} transactions. Try again.
        </p>
      ) : null}
    </div>
  );
}
