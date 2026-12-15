import type { StatementImporter } from "@checkzy/core";

/**
 * STUB until CHE-6 (import comes in CHE-6). Onboarding and Home already hand the picked PDF
 * to the StatementImporter port; CHE-6 replaces this with the pdfjs worker + Capitec parser.
 * It reads nothing and logs nothing (the file is a bank statement).
 */
export const statementImporterStub: StatementImporter = {
  importStatement: () => Promise.resolve(),
};
