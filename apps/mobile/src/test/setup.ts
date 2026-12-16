import "@testing-library/jest-dom/vitest";
import { cleanup } from "@testing-library/react";
import { afterEach } from "vitest";

afterEach(() => {
  cleanup();
});

// jsdom does not implement scrolling; TanStack Router's scroll restoration calls it. (Node-environment tests have no window.)
if (typeof window !== "undefined") window.scrollTo = () => undefined;
