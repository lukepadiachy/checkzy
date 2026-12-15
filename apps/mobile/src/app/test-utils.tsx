import { createMemoryHistory, RouterProvider } from "@tanstack/react-router";
import { render } from "@testing-library/react";
import { createBackStack } from "./back-stack";
import { createContainer } from "./container";
import { Providers } from "./providers";
import { createAppRouter } from "./router";

/** Renders the whole app at a path with an in-memory history and a back stack the test can press. */
export function renderApp(initialPath = "/") {
  const router = createAppRouter(createMemoryHistory({ initialEntries: [initialPath] }));
  const backStack = createBackStack();
  render(
    <Providers container={createContainer()} backStack={backStack}>
      <RouterProvider router={router} />
    </Providers>,
  );
  return { router, backStack };
}
