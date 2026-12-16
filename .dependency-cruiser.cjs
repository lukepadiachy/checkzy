/**
 * Architecture rules (docs/architecture.md §3 and §5). Run with `pnpm check:arch`;
 * `pnpm lint` / `turbo run lint` runs it first. A violation fails the build.
 *
 * Rules target runtime code (src/). Tooling files such as vitest.config.ts may use
 * @checkzy/config. Imports are matched both as resolved workspace paths (packages/x/...) and as
 * bare specifiers, so a forbidden import still fails when the package is not a
 * declared dependency and cannot be resolved.
 */
const FRAMEWORK_OR_INFRA =
  "^(react|react-dom|@capacitor/.+|drizzle-orm|drizzle-kit|pdfjs-dist)(/|$)|(^|/)node_modules/(react|react-dom|@capacitor/[^/]+|drizzle-orm|drizzle-kit|pdfjs-dist)/";
const OTHER_WORKSPACE_PACKAGES =
  "^(apps/|packages/(?!core/))|^@checkzy/(?!core(/|$))|^mobile(/|$)";

/** @type {import("dependency-cruiser").IConfiguration} */
module.exports = {
  forbidden: [
    {
      name: "core-no-framework-or-infra",
      comment:
        "packages/core is pure TypeScript: no React, Capacitor, Drizzle or pdfjs. Depend on a port instead.",
      severity: "error",
      from: { path: "^packages/core/src/" },
      to: { path: FRAMEWORK_OR_INFRA },
    },
    {
      name: "core-no-workspace-imports",
      comment: "packages/core imports nothing from other workspace packages; they depend on core, not the reverse.",
      severity: "error",
      from: { path: "^packages/core/src/" },
      to: { path: OTHER_WORKSPACE_PACKAGES },
    },
    {
      name: "features-not-db-or-native-ai",
      comment:
        "Features talk to use cases via hooks. Only apps/mobile/src/app/container.ts may import db or capacitor-ai.",
      severity: "error",
      from: { path: "^apps/mobile/src/features/" },
      to: { path: "^packages/(db|capacitor-ai)/|^@checkzy/(db|capacitor-ai)(/|$)" },
    },
    {
      name: "features-not-pdf-or-parsers",
      comment: "Features never read PDFs or touch plugins: pdfjs runs in the worker; the container wires parsers. Tests may use fixtures.",
      severity: "error",
      from: { path: "^apps/mobile/src/features/", pathNot: "\\.test\\.tsx?$" },
      to: {
        path: "^(pdfjs-dist|@capacitor/.+)(/|$)|(^|/)node_modules/(pdfjs-dist|@capacitor/[^/]+)/|^packages/(statement-parsers|categorisation)/|^@checkzy/(statement-parsers|categorisation)(/|$)",
      },
    },
    {
      name: "adapters-depend-on-core-only",
      comment: "statement-parsers, categorisation and db may import core only (plus their own libraries).",
      severity: "error",
      from: { path: "^packages/(statement-parsers|categorisation|db)/src/" },
      to: {
        path: "^(apps/|packages/|@checkzy/)",
        pathNot: "^(packages/(core|$1)/|@checkzy/core(/|$))",
      },
    },
    {
      name: "ui-no-domain-or-adapters",
      comment: "@checkzy/ui is presentation only: no imports from adapters or the app.",
      severity: "error",
      from: { path: "^packages/ui/src/" },
      to: { path: "^(apps/|packages/(statement-parsers|categorisation|db|ai|capacitor-ai)/)|^@checkzy/(statement-parsers|categorisation|db|ai|capacitor-ai)(/|$)" },
    },
    {
      name: "no-circular",
      severity: "error",
      from: {},
      to: { circular: true },
    },
  ],
  options: {
    doNotFollow: { path: "node_modules" },
    exclude: { path: "(^|/)(node_modules|dist|coverage|android)/" },
    tsPreCompilationDeps: true,
    enhancedResolveOptions: {
      exportsFields: ["exports"],
      conditionNames: ["import", "require", "node", "default", "types"],
      extensions: [".ts", ".tsx", ".js", ".mjs", ".cjs", ".json"],
    },
  },
};
