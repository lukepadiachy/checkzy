import { createMemoryHistory, RouterProvider } from "@tanstack/react-router";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { createContainer } from "./container";
import { Providers } from "./providers";
import { createAppRouter } from "./router";

function renderApp(initialPath = "/") {
  const router = createAppRouter(createMemoryHistory({ initialEntries: [initialPath] }));
  render(
    <Providers container={createContainer()}>
      <RouterProvider router={router} />
    </Providers>,
  );
}

describe("App shell", () => {
  it("shows the branded Home screen and moves between the four tabs", async () => {
    const user = userEvent.setup();
    renderApp();

    expect(await screen.findByRole("heading", { level: 1, name: "Checkzy" })).toBeInTheDocument();
    expect(screen.getByText("Check where your money goes.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Import a statement" })).toBeInTheDocument();

    const nav = screen.getByRole("navigation", { name: "Main" });
    const home = screen.getByRole("link", { name: "Home" });
    expect(nav).toContainElement(home);
    expect(home).toHaveAttribute("aria-current", "page");

    await user.click(screen.getByRole("link", { name: "Subscriptions" }));

    expect(await screen.findByRole("heading", { level: 1, name: "Subscriptions" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Subscriptions" })).toHaveAttribute("aria-current", "page");
    expect(screen.getByRole("link", { name: "Transactions" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Settings" })).toBeInTheDocument();
  });
});
