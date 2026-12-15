import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { ScreenHeader } from "./ScreenHeader";

describe("ScreenHeader", () => {
  it("renders the screen title as the h1 with no back button by default", () => {
    render(<ScreenHeader title="Transactions" subtitle="Sample data" />);

    expect(screen.getByRole("heading", { level: 1, name: "Transactions" })).toBeInTheDocument();
    expect(screen.getByText("Sample data")).toBeInTheDocument();
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });

  it("shows a labelled 48 dp back button that calls onBack", async () => {
    const user = userEvent.setup();
    const onBack = vi.fn();
    render(<ScreenHeader title="Sample Grocer" onBack={onBack} backLabel="Back to Transactions" />);

    const back = screen.getByRole("button", { name: "Back to Transactions" });
    expect(back).toHaveClass("size-12");
    await user.click(back);

    expect(onBack).toHaveBeenCalledOnce();
  });
});
