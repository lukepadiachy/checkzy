import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { SearchField } from "./SearchField";

describe("SearchField", () => {
  it("is a labelled search box", async () => {
    const user = userEvent.setup();
    render(<SearchField label="Search merchants or amounts" />);
    const box = screen.getByRole("searchbox", { name: "Search merchants or amounts" });
    expect(box).toHaveAttribute("placeholder", "Search merchants or amounts");
    await user.type(box, "kwik");
    expect(box).toHaveValue("kwik");
  });
});
