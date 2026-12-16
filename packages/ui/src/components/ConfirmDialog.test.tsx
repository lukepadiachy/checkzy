import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { describe, expect, it } from "vitest";
import { Button } from "./Button";
import { ConfirmDialog } from "./ConfirmDialog";

function Harness() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button onClick={() => { setOpen(true); }}>Delete all data</Button>
      <ConfirmDialog
        open={open}
        onOpenChange={setOpen}
        title="Delete all Checkzy data?"
        description="It can't be undone."
        actions={<Button variant="secondary" onClick={() => { setOpen(false); }}>Cancel</Button>}
      />
    </>
  );
}

describe("ConfirmDialog", () => {
  it("is a labelled, described alert dialog that returns focus when cancelled", async () => {
    const user = userEvent.setup();
    render(<Harness />);
    const trigger = screen.getByRole("button", { name: "Delete all data" });
    await user.click(trigger);

    const dialog = screen.getByRole("alertdialog", { name: "Delete all Checkzy data?" });
    expect(dialog).toHaveAccessibleDescription("It can't be undone.");

    await user.click(screen.getByRole("button", { name: "Cancel" }));
    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
    expect(trigger).toHaveFocus();
  });

  it("closes on Escape", async () => {
    const user = userEvent.setup();
    render(<Harness />);
    await user.click(screen.getByRole("button", { name: "Delete all data" }));
    await user.keyboard("{Escape}");
    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
  });
});
