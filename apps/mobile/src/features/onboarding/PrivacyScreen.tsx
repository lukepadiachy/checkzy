import {
  BankIcon,
  Button,
  Card,
  ChevronRightIcon,
  cn,
  LockIcon,
  PhoneIcon,
  ShieldIcon,
  StatementIcon,
  TrashIcon,
  type IconComponent,
} from "@checkzy/ui";
import { useNavigate } from "@tanstack/react-router";
import { OnboardingPage } from "./OnboardingPage";

const JOURNEY: readonly { label: string; Icon: IconComponent; tile: string }[] = [
  { label: "Statement PDF", Icon: StatementIcon, tile: "border border-line bg-bg text-muted" },
  { label: "Checkzy on your phone", Icon: PhoneIcon, tile: "bg-primary text-on-primary" },
  { label: "Stays on your phone", Icon: LockIcon, tile: "bg-primary-soft text-primary" },
];

const PROMISES: readonly { title: string; detail: string; Icon: IconComponent }[] = [
  { title: "No bank login. Ever.", detail: "We never ask for your Capitec PIN or password.", Icon: BankIcon },
  {
    title: "Processed on your phone",
    detail: "Reading, sorting and AI all happen on this device.",
    Icon: PhoneIcon,
  },
  { title: "Delete everything, anytime", detail: "One tap in Settings wipes it all.", Icon: TrashIcon },
];

/** 02 Privacy: the on-device promise. */
export function PrivacyScreen() {
  const navigate = useNavigate();
  return (
    <OnboardingPage
      step={1}
      footer={
        <Button
          onClick={() => {
            void navigate({ to: "/onboarding/payday" });
          }}
        >
          Sounds good
        </Button>
      }
    >
      <p className="inline-flex items-center gap-1.5 self-start rounded-full bg-primary-soft px-3 py-1.5 text-meta font-semibold text-primary">
        <ShieldIcon aria-hidden="true" className="size-4" />
        Our promise
      </p>
      <h1 className="font-display text-title font-bold">Your statements never leave your phone.</h1>
      <p className="text-body text-muted">Checkzy reads your PDF right here. We never get a copy of your bank data.</p>

      <Card className="flex flex-col gap-3 p-4">
        <ol aria-label="Where your statement goes" className="flex items-start justify-between gap-1">
          {JOURNEY.map(({ label, Icon, tile }, index) => (
            <li key={label} className="relative flex min-w-0 flex-1 flex-col items-center gap-2 text-center">
              {index > 0 && (
                <ChevronRightIcon aria-hidden="true" className="absolute top-4 -left-2 size-4 text-muted" />
              )}
              <span aria-hidden="true" className={cn("inline-flex size-12 items-center justify-center rounded-control", tile)}>
                <Icon className="size-5" />
              </span>
              <span className="text-caption font-semibold">{label}</span>
            </li>
          ))}
        </ol>
        <p className="text-center text-meta text-muted">
          Your statement goes into Checkzy and stays there. Nothing is uploaded.
        </p>
      </Card>

      <ul className="flex flex-col gap-4">
        {PROMISES.map(({ title, detail, Icon }) => (
          <li key={title} className="flex items-start gap-3">
            <span aria-hidden="true" className="inline-flex size-9 shrink-0 items-center justify-center rounded-tile bg-primary-soft text-primary">
              <Icon className="size-4" />
            </span>
            <span className="flex flex-col">
              <span className="text-heading font-bold">{title}</span>
              <span className="text-meta text-muted">{detail}</span>
            </span>
          </li>
        ))}
      </ul>
    </OnboardingPage>
  );
}
