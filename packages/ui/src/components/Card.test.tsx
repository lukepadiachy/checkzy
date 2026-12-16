import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { Button } from "./Button";
import { Card } from "./Card";
import { ProgressSteps } from "./ProgressSteps";

describe("Card", () => {
  it.each([
    ["default", "bg-surface"],
    ["hero", "bg-primary"],
    ["callout", "bg-amber-soft"],
  ] as const)("renders the %s tone", (tone, bgClass) => {
    render(<Card tone={tone}>Content</Card>);

    expect(screen.getByText("Content")).toHaveClass("rounded-card", bgClass);
  });
});

describe("Button", () => {
  it("is a 48 dp, non-submitting button with a visible focus style", () => {
    render(<Button variant="destructive">Delete all data</Button>);

    const button = screen.getByRole("button", { name: "Delete all data" });
    expect(button).toHaveAttribute("type", "button");
    expect(button).toHaveClass("min-h-12", "w-full", "bg-danger", "focus-visible:outline-2");
  });

  it("can be an inline tonal button", () => {
    render(
      <Button variant="tonal" fullWidth={false}>
        Change
      </Button>,
    );

    const button = screen.getByRole("button", { name: "Change" });
    expect(button).toHaveClass("bg-primary-soft", "w-auto");
    expect(button).not.toHaveClass("w-full");
  });
});

describe("ProgressSteps", () => {
  it("marks the current step and states every step's status in text", () => {
    render(
      <ProgressSteps
        steps={[
          { id: "read", label: "Reading PDF", status: "done" },
          { id: "cat", label: "Categorising", status: "current" },
          { id: "subs", label: "Finding subscriptions", status: "upcoming" },
        ]}
      />,
    );

    const items = screen.getAllByRole("listitem");
    expect(items[0]).toHaveTextContent("Reading PDF, done");
    expect(items[1]).toHaveAttribute("aria-current", "step");
    expect(items[1]).toHaveTextContent("Categorising, in progress");
    expect(items[2]).toHaveTextContent("Finding subscriptions, up next");
  });

  it("shows a step's detail line under its label", () => {
    render(<ProgressSteps steps={[{ id: "read", label: "Reading statement", status: "done", detail: "3 pages" }]} />);

    expect(screen.getByRole("listitem")).toHaveTextContent("Reading statement, done3 pages");
  });
});
