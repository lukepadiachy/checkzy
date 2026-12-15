import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { PageDots } from "./PageDots";

describe("PageDots", () => {
  it("says which step this is and widens the current dot", () => {
    const { container } = render(<PageDots count={4} current={2} />);

    expect(screen.getByText("Step 3 of 4")).toBeInTheDocument();
    const dots = container.querySelectorAll("[aria-hidden='true']");
    expect(dots).toHaveLength(4);
    expect(dots[2]).toHaveClass("w-6", "bg-primary");
    expect(dots[0]).toHaveClass("w-2");
  });
});
