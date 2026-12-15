import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { describe, expect, it, vi } from "vitest";
import { BottomSheet } from "./BottomSheet";
import { Button } from "./Button";

function Harness({ onOpenChange }: { onOpenChange?: (open: boolean) => void }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button onClick={() => { setOpen(true); }}>Change</Button>
      <BottomSheet
        open={open}
        onOpenChange={(next) => {
          onOpenChange?.(next);
          setOpen(next);
        }}
        title="Choose a category"
        description="for Sample Grocer"
        footer={<Button onClick={() => { setOpen(false); }}>Save category</Button>}
      >
        <p>Body</p>
      </BottomSheet>
    </>
  );
}

describe("BottomSheet", () => {
  it("is closed until opened, then is a labelled modal dialog", async () => {
    const user = userEvent.setup();
    render(<Harness />);
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Change" }));

    const dialog = screen.getByRole("dialog", { name: "Choose a category" });
    expect(dialog).toHaveAccessibleDescription("for Sample Grocer");
    expect(screen.getByRole("button", { name: "Save category" })).toBeInTheDocument();
  });

  it("closes on Escape and returns focus to the trigger", async () => {
    const user = userEvent.setup();
    const onOpenChange = vi.fn();
    render(<Harness onOpenChange={onOpenChange} />);
    await user.click(screen.getByRole("button", { name: "Change" }));

    await user.keyboard("{Escape}");

    expect(onOpenChange).toHaveBeenCalledWith(false);
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    await waitFor(() => {
      expect(screen.getByRole("button", { name: "Change" })).toHaveFocus();
    });
  });
});
