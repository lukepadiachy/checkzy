import { describe, expect, it } from "vitest";
import { backupStatus } from "./backup-reminder";

const now = new Date(2026, 11, 16, 10);

describe("backup reminder (30 days)", () => {
  it("reports today as 0 days and does not nudge", () => {
    expect(backupStatus({ lastBackupAt: new Date(2026, 11, 16, 8).toISOString(), firstImportAt: null, hasData: true, now })).toEqual({
      daysSinceBackup: 0,
      nudge: false,
    });
  });

  it("does not nudge at exactly 30 days, nudges at 31", () => {
    const at30 = new Date(2026, 10, 16, 9).toISOString();
    const at31 = new Date(2026, 10, 15, 9).toISOString();
    expect(backupStatus({ lastBackupAt: at30, firstImportAt: null, hasData: true, now }).nudge).toBe(false);
    expect(backupStatus({ lastBackupAt: at31, firstImportAt: null, hasData: true, now })).toEqual({ daysSinceBackup: 31, nudge: true });
  });

  it("never backed up: nudges once the first import still on the phone is over 30 days old", () => {
    const old = new Date(2026, 9, 1).toISOString();
    const recent = new Date(2026, 11, 1).toISOString();
    expect(backupStatus({ lastBackupAt: null, firstImportAt: old, hasData: true, now })).toEqual({ daysSinceBackup: null, nudge: true });
    expect(backupStatus({ lastBackupAt: null, firstImportAt: recent, hasData: true, now }).nudge).toBe(false);
  });

  it("never nudges with nothing to lose", () => {
    const old = new Date(2025, 0, 1).toISOString();
    expect(backupStatus({ lastBackupAt: old, firstImportAt: old, hasData: false, now }).nudge).toBe(false);
  });

  it("never backed up and nothing imported (sample data only): no nudge", () => {
    expect(backupStatus({ lastBackupAt: null, firstImportAt: null, hasData: true, now }).nudge).toBe(false);
  });
});
