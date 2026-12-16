import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { RecurringBadge } from "./RecurringBadge";

describe("RecurringBadge", () => {
  it("says Recurring in words, with a decorative icon", () => {
    const { container } = render(<RecurringBadge />);
    expect(screen.getByText("Recurring")).toBeInTheDocument();
    expect(container.querySelector("svg")).toHaveAttribute("aria-hidden", "true");
  });
});
