import "@fontsource-variable/inter";
import "@fontsource-variable/space-grotesk";
import "./index.css";

import { RouterProvider } from "@tanstack/react-router";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { registerBackButton } from "./app/back-button";
import { createContainer } from "./app/container";
import { Providers } from "./app/providers";
import { createAppRouter } from "./app/router";

const rootElement = document.getElementById("root");
if (rootElement === null) {
  throw new Error("index.html is missing #root");
}

const router = createAppRouter();
const container = createContainer();

registerBackButton(router).catch((error: unknown) => {
  // The app still works without the bridge; the system back gesture then closes it.
  console.error("Android back-button bridge failed to register", error);
});

createRoot(rootElement).render(
  <StrictMode>
    <Providers container={container}>
      <RouterProvider router={router} />
    </Providers>
  </StrictMode>,
);
