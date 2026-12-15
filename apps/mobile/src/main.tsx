import "@checkzy/ui/fonts";
import "./index.css";

import { RouterProvider } from "@tanstack/react-router";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { registerBackButton } from "./app/back-button";
import { createBackStack } from "./app/back-stack";
import { createContainer } from "./app/container";
import { Providers } from "./app/providers";
import { createAppQueryClient } from "./app/query-client";
import { createAppRouter } from "./app/router";

const rootElement = document.getElementById("root");
if (rootElement === null) {
  throw new Error("index.html is missing #root");
}

const container = createContainer();
const queryClient = createAppQueryClient();
const router = createAppRouter({ queryClient, container });
const backStack = createBackStack();

registerBackButton(router, backStack).catch((error: unknown) => {
  // The app still works without the bridge; the system back gesture then closes it.
  console.error("Android back-button bridge failed to register", error);
});

createRoot(rootElement).render(
  <StrictMode>
    <Providers container={container} backStack={backStack} queryClient={queryClient}>
      <RouterProvider router={router} />
    </Providers>
  </StrictMode>,
);
