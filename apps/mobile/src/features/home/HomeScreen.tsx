import { Button } from "@checkzy/ui";

export function HomeScreen() {
  return (
    <section aria-labelledby="home-title" className="flex min-h-full flex-col justify-center gap-8 px-6 py-12">
      <div className="flex flex-col gap-3">
        <h1 id="home-title" className="font-display text-money-xl font-bold tracking-tight text-primary">
          Checkzy
        </h1>
        <p className="font-display text-title font-semibold text-text">Check where your money goes.</p>
        <p className="text-body text-muted">
          Import a bank statement and see your spending, subscriptions and debit orders. Everything stays on your
          phone.
        </p>
      </div>
      {/* Wired to the import flow in CHE-6. */}
      <Button variant="primary">Import a statement</Button>
    </section>
  );
}
