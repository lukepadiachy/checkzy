import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { Amount } from "./Amount";
import { IconTile } from "./IconTile";
import { ListRow, RowList } from "./ListRow";

describe("ListRow", () => {
  it("shows title, subtitle and the trailing amount", () => {
    render(
      <ListRow leading={<IconTile>Nf</IconTile>} title="Sample Streaming" subtitle="Monthly" trailing={<Amount cents={19900} />} />,
    );

    expect(screen.getByText("Sample Streaming")).toBeInTheDocument();
    expect(screen.getByText("Monthly")).toBeInTheDocument();
    expect(screen.getByText("R199.00")).toBeInTheDocument();
  });

  it("renders as its child with asChild, so the whole row is one link", () => {
    render(
      <RowList>
        <li>
          <ListRow asChild title="Sample Grocer" subtitle="Groceries" trailing={<Amount cents={-34260} />}>
            <a href="/transactions/1" />
          </ListRow>
        </li>
      </RowList>,
    );

    const link = screen.getByRole("link");
    expect(link).toHaveAttribute("href", "/transactions/1");
    expect(link).toHaveTextContent("Sample GrocerGroceries−R342.60");
    expect(link).toHaveClass("min-h-16");
  });

  it("hides the leading tile from assistive tech: the title names the row", () => {
    render(<ListRow leading={<IconTile>Nf</IconTile>} title="Sample Streaming" />);

    expect(screen.getByText("Nf")).toHaveAttribute("aria-hidden", "true");
  });
});
