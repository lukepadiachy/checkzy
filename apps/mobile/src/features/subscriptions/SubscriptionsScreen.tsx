import { Card, RecurringIcon, ScreenHeader } from "@checkzy/ui";

/** Shell placeholder (14 Subscriptions header). The debit order hunter arrives in CHE-9. */
export function SubscriptionsScreen() {
  return (
    <div className="flex flex-col">
      <ScreenHeader title="Subscriptions" subtitle="and debit orders, found in your statements" />
      <div className="px-4">
        <Card className="flex flex-col items-start gap-2 p-4">
          <RecurringIcon aria-hidden="true" className="size-6 text-primary" />
          <p className="text-heading font-bold">Nothing to show yet</p>
          <p className="text-body text-muted">
            Import a statement and Checkzy lists your subscriptions and debit orders here. Coming in CHE-9.
          </p>
        </Card>
      </div>
    </div>
  );
}
