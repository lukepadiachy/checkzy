import { describe, expect, it } from "vitest";
import { deleteAllSummary, lastBackupText, passphraseProblemText, restoreErrorText } from "./settings-text";

describe("settings text", () => {
  it.each([
    [null, "Not backed up yet"],
    [0, "Last backup: today"],
    [1, "Last backup: yesterday"],
    [12, "Last backup: 12 days ago"],
  ])("last backup %s days ago reads %s", (days, text) => {
    expect(lastBackupText({ daysSinceBackup: days, nudge: false })).toBe(text);
  });

  it("says the wrong passphrase plainly", () => {
    expect(restoreErrorText("wrong-passphrase")).toBe("That passphrase is wrong. Nothing was changed.");
    expect(restoreErrorText("not-a-backup")).toMatch(/isn't a Checkzy backup/);
    expect(restoreErrorText("newer-version")).toMatch(/newer version/);
  });

  it("states the passphrase problems", () => {
    expect(passphraseProblemText("too-short")).toBe("Use at least 12 characters.");
    expect(passphraseProblemText("mismatch")).toBe("The two passphrases don't match.");
  });

  it("matches design 19's sentence, with singulars", () => {
    expect(deleteAllSummary({ transactions: 612, statements: 1 })).toBe(
      "This removes 612 transactions, 1 imported statement, your categories and settings from this phone. It can't be undone, because we don't have a copy.",
    );
    expect(deleteAllSummary({ transactions: 1, statements: 2 })).toMatch(/^This removes 1 transaction, 2 imported statements/);
  });
});
