/// <reference types="node" />
import { vitestPreset } from "@checkzy/config/vitest";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { createReadStream } from "node:fs";
import { createRequire } from "node:module";
import { dirname } from "node:path";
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

/**
 * jeep-sqlite (the SQLite plugin's browser implementation) fetches /assets/sql-wasm.wasm.
 * Served by the dev server only, so the ~650 KB wasm never ends up in the APK.
 */
function serveSqlWasmInDev(): Plugin {
  const require = createRequire(import.meta.url);
  const fromJeep = createRequire(`${dirname(require.resolve("jeep-sqlite/package.json"))}/`);
  const wasmPath = fromJeep.resolve("sql.js/dist/sql-wasm.wasm");
  return {
    name: "checkzy-sql-wasm",
    apply: "serve",
    configureServer(server) {
      server.middlewares.use("/assets/sql-wasm.wasm", (_request, response) => {
        response.setHeader("Content-Type", "application/wasm");
        createReadStream(wasmPath).pipe(response);
      });
    },
  };
}

const DEV_TOOLS_BUILD = process.env["VITE_CHECKZY_DEV_TOOLS"] === "true";

/**
 * The bundler emits a lazy chunk even when the code that loads it is dropped, so a build
 * without the developer tools swaps in an empty panel: no seeding code or fake data in the
 * APK. Build only: `pnpm dev` and the tests keep the real panel.
 */
function stripDevToolsFromBuild(): Plugin {
  return {
    name: "checkzy-strip-dev-tools",
    enforce: "pre",
    apply: (_config, { command }) => command === "build" && !DEV_TOOLS_BUILD,
    async resolveId(source, importer, options) {
      if (!source.endsWith("/app/dev/DevToolsPanel")) return null;
      return this.resolve(`${source}.disabled`, importer, { ...options, skipSelf: true });
    },
  };
}

export default mergeConfig(
  vitestPreset,
  defineConfig({
    plugins: [react(), tailwindcss(), contentSecurityPolicy(), serveSqlWasmInDev(), stripDevToolsFromBuild()],
    // A literal, so the bundler drops the developer tools from builds without the variable
    // (src/app/flags.ts). `VITE_CHECKZY_DEV_TOOLS=true pnpm android:build` keeps them.
    define: { __CHECKZY_DEV_TOOLS__: JSON.stringify(DEV_TOOLS_BUILD) },
    server: { port: 5173, strictPort: true },
    build: { target: "es2022" },
    test: {
      // Screen tests use the real repositories on Node's built-in SQLite (experimental on Node 22).
      execArgv: ["--disable-warning=ExperimentalWarning"],
      environment: "jsdom",
      setupFiles: ["./src/test/setup.ts"],
    },
  }),
);
