import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { describe, expect, it, vi } from "vitest";
import { Switch } from "./Switch";

function Harness({ onChange }: { onChange?: (checked: boolean) => void }) {
  const [checked, setChecked] = useState(false);
  return (
    <Switch
      checked={checked}
      onCheckedChange={(next) => {
        onChange?.(next);
        setChecked(next);
      }}
      label="Apply to all Sample transactions"
      description="7 transactions, now and in future imports"
    />
  );
}

describe("Switch", () => {
  it("is a labelled, described switch that toggles on click", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<Harness onChange={onChange} />);

    const control = screen.getByRole("switch", { name: "Apply to all Sample transactions" });
    expect(control).toHaveAccessibleDescription("7 transactions, now and in future imports");
    expect(control).not.toBeChecked();

    await user.click(control);
    expect(control).toBeChecked();
    expect(onChange).toHaveBeenCalledWith(true);
  });

  it("toggles from the keyboard", async () => {
    const user = userEvent.setup();
    render(<Harness />);
    await user.tab();
    await user.keyboard(" ");
    expect(screen.getByRole("switch")).toBeChecked();
  });

  it("does nothing while disabled", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<Switch checked={false} onCheckedChange={onChange} label="Off" disabled />);
    await user.click(screen.getByRole("switch", { name: "Off" }));
    expect(onChange).not.toHaveBeenCalled();
  });
});
