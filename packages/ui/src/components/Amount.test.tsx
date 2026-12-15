import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { Amount } from "./Amount";

describe("Amount", () => {
  it("renders money out with a real minus sign, tabular figures and the text colour", () => {
    render(<Amount cents={-34260} />);

    const amount = screen.getByText("−R342.60");
    expect(amount).toHaveClass("tabular-nums", "font-display", "text-text");
    expect(amount).toHaveAttribute("data-sign", "negative");
  });

  it("renders money in teal", () => {
    render(<Amount cents={124050} />);

    const amount = screen.getByText("R1 240.50");
    expect(amount).toHaveClass("text-primary");
    expect(amount).toHaveAttribute("data-sign", "positive");
  });

  it("renders zero in the text colour", () => {
    render(<Amount cents={0} />);

    expect(screen.getByText("R0.00")).toHaveClass("text-text");
  });
});
