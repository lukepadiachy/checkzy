/** A statement file the user picked (file picker now; "Share to Checkzy" in CHE-6). */
export interface PickedStatementFile {
  readonly name: string;
  readonly sizeBytes: number;
  readBytes(): Promise<ArrayBuffer>;
}

/**
 * Takes a picked statement and imports it. Onboarding and Home hand files to this port;
 * the parsing implementation arrives in CHE-6 (until then the container wires a stub).
 */
export interface StatementImporter {
  importStatement(file: PickedStatementFile): Promise<void>;
}
