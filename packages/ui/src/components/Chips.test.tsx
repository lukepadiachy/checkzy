import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { Chip } from "./Chip";
import { FilterChip } from "./FilterChip";

describe("Chip", () => {
  it.each([
    ["primary", "text-primary"],
    ["amber", "text-on-amber-soft"],
    ["danger", "text-danger"],
    ["neutral", "text-muted"],
  ] as const)("uses the %s tone", (tone, textClass) => {
    render(<Chip tone={tone}>Label</Chip>);

    expect(screen.getByText("Label")).toHaveClass(textClass);
  });
});

describe("FilterChip", () => {
  it("exposes its state with aria-pressed and has a 48 dp touch target", async () => {
    const user = userEvent.setup();
    const onClick = vi.fn();
    render(
      <>
        <FilterChip selected>All</FilterChip>
        <FilterChip selected={false} attention onClick={onClick}>
          Needs a category (6)
        </FilterChip>
      </>,
    );

    expect(screen.getByRole("button", { name: "All" })).toHaveAttribute("aria-pressed", "true");
    const needs = screen.getByRole("button", { name: "Needs a category (6)" });
    expect(needs).toHaveAttribute("aria-pressed", "false");
    expect(needs).toHaveClass("min-h-12");

    await user.click(needs);
    expect(onClick).toHaveBeenCalledOnce();
  });
});
