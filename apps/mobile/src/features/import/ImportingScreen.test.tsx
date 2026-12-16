import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import type { ProgressView } from "./import-session";
import { ImportingScreen } from "./ImportingScreen";

const FILE = { name: "statement.fake.pdf", sizeBytes: 2048 };
const CHECKING: ProgressView = {
  step: "subscriptions",
  percent: 97,
  pageCount: 4,
  bankName: "Capitec",
  found: 120,
  categorised: 120,
  recurringFound: 9,
  saving: false,
};

describe("06 Importing", () => {
  it("Checking for subscriptions says how many it found", () => {
    const { rerender } = render(<ImportingScreen file={FILE} progress={{ ...CHECKING, recurringFound: null }} onCancel={vi.fn()} />);
    expect(screen.getByText("Looking for debit orders")).toBeInTheDocument();
    rerender(<ImportingScreen file={FILE} progress={CHECKING} onCancel={vi.fn()} />);
    expect(screen.getByText("9 found")).toBeInTheDocument();
  });

  it("Cancel works until saving starts", async () => {
    const user = userEvent.setup();
    const onCancel = vi.fn();
    render(<ImportingScreen file={FILE} progress={CHECKING} onCancel={onCancel} />);

    await user.click(screen.getByRole("button", { name: "Cancel" }));

    expect(onCancel).toHaveBeenCalledOnce();
  });

  it("while saving, Cancel stays on screen but is disabled", async () => {
    const user = userEvent.setup();
    const onCancel = vi.fn();
    render(<ImportingScreen file={FILE} progress={{ ...CHECKING, percent: 99, saving: true }} onCancel={onCancel} />);

    const cancel = screen.getByRole("button", { name: "Cancel" });
    await user.click(cancel);

    expect(cancel).toBeDisabled();
    expect(onCancel).not.toHaveBeenCalled();
    expect(screen.getByText("9 found · saving your transactions")).toBeInTheDocument();
    expect(screen.getByRole("progressbar", { name: "Import progress" })).toHaveAttribute("aria-valuenow", "99");
  });
});
