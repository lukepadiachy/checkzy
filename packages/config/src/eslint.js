// Shared ESLint flat config: typescript-eslint strict + type-checked rules.
// Each package calls createConfig({ tsconfigRootDir: import.meta.dirname }).
import js from "@eslint/js";
import reactHooks from "eslint-plugin-react-hooks";
import reactRefresh from "eslint-plugin-react-refresh";
import globals from "globals";
import tseslint from "typescript-eslint";

/**
 * @param {{ tsconfigRootDir: string, react?: boolean }} options
 * @returns {import("eslint").Linter.Config[]}
 */
export function createConfig({ tsconfigRootDir, react = false }) {
  return tseslint.config(
    { ignores: ["dist/**", "coverage/**", "android/**", "node_modules/**"] },
    js.configs.recommended,
    ...tseslint.configs.strictTypeChecked,
    ...tseslint.configs.stylisticTypeChecked,
    {
      languageOptions: {
        globals: react ? globals.browser : globals.es2023,
        parserOptions: {
          projectService: true,
          tsconfigRootDir,
        },
      },
      rules: {
        "@typescript-eslint/consistent-type-imports": "error",
        // Both are fine: `type Props = {...}` for React props, interfaces for ports.
        "@typescript-eslint/consistent-type-definitions": "off",
        "@typescript-eslint/restrict-template-expressions": ["error", { allowNumber: true }],
      },
    },
    ...(react
      ? [
          reactHooks.configs.flat["recommended-latest"],
          {
            files: ["**/*.tsx"],
            plugins: { "react-refresh": reactRefresh },
            rules: { "react-refresh/only-export-components": ["warn", { allowConstantExport: true }] },
          },
        ]
      : []),
    {
      // Plain JS config files are outside every tsconfig: lint them without type info.
      files: ["**/*.js"],
      extends: [tseslint.configs.disableTypeChecked],
      languageOptions: { globals: globals.node },
    },
  );
}
