import { vitestPreset } from "@checkzy/config/vitest";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import type { Plugin } from "vite";
import { defineConfig, mergeConfig } from "vitest/config";

/**
 * Strict Content Security Policy for the shipped bundle only. The Vite dev server
 * needs inline scripts and a websocket for HMR, so dev runs without it.
 * connect-src gains the model host when the optional model download lands (CHE-11).
 */
const CONTENT_SECURITY_POLICY = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self'",
  "connect-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'none'",
].join("; ");

function contentSecurityPolicy(): Plugin {
  return {
    name: "checkzy-csp",
    apply: "build",
    transformIndexHtml: () => [
      {
        tag: "meta",
        attrs: { "http-equiv": "Content-Security-Policy", content: CONTENT_SECURITY_POLICY },
        injectTo: "head",
      },
    ],
  };
}

export default mergeConfig(
  vitestPreset,
  defineConfig({
    plugins: [react(), tailwindcss(), contentSecurityPolicy()],
    server: { port: 5173, strictPort: true },
    build: { target: "es2022" },
    test: {
      environment: "jsdom",
      setupFiles: ["./src/test/setup.ts"],
    },
  }),
);
