/** Removes everything Checkzy keeps on the phone: database file, its key, cached shared PDFs. */
export interface DataEraser {
  eraseAll(): Promise<void>;
}
