import { BackButton } from "@checkzy/ui";

type Props = {
  onBack: () => void;
  backLabel?: string;
  /** 05 Import's title is the page heading; on 06–08 the screen's own h1 follows. */
  asHeading?: boolean;
};

/** The import flow's header: back chevron and "Import statement" on one row, as designed. */
export function FlowHeader({ onBack, backLabel = "Back to Import statement", asHeading = false }: Props) {
  const Title = asHeading ? "h1" : "span";
  return (
    <header className="flex items-center gap-1 px-4 pt-4 pb-2">
      <BackButton onClick={onBack} label={backLabel} />
      <Title className="font-display text-heading font-bold">Import statement</Title>
    </header>
  );
}
