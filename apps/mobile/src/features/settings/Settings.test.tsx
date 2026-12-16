import { SETTINGS_KEYS, type BackupFileSaver } from "@checkzy/core";
import { FIXTURES, readFixture } from "@checkzy/statement-parsers/testing";
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { createTestContainer, fakeReminders, preloadFixturePages, renderApp } from "../../app/test-utils";

/* Synthetic fixture statement and obvious test passphrases only. */

const PASSPHRASE = "correct horse battery staple test";
const clock = { now: () => new Date(2026, 10, 20, 10) };

beforeAll(() => preloadFixturePages([FIXTURES.threeMonth]), 30_000);

function capturingSaver(result: "saved" | "cancelled" = "saved"): BackupFileSaver & { files: Uint8Array[] } {
  const files: Uint8Array[] = [];
  return {
    files,
    save: ({ bytes }) => {
      files.push(bytes);
      return Promise.resolve(result);
    },
  };
}

async function settingsWithStatement({ saver = capturingSaver(), reminders = fakeReminders() } = {}) {
  const restartApp = vi.fn();
  const container = await createTestContainer({ seed: false, clock, reminders: reminders.scheduler, backupFiles: saver, restartApp });
  await container.statementImporter.importStatement({ bytes: readFixture(FIXTURES.threeMonth) });
  const rendered = await renderApp("/settings", container);
  await screen.findByText("Capitec · Sep → Nov 2026");
  return { ...rendered, saver, reminders, restartApp };
}

async function openBackup(user: ReturnType<typeof userEvent.setup>) {
  await user.click(screen.getByRole("button", { name: "Back up now" }));
  return screen.findByRole("dialog", { name: "Back up your data" });
}

describe("17 Settings", () => {
  it("shows the payday, the statement, the backup state and privacy; no AI row while the flag is off", async () => {
    await settingsWithStatement();
    expect(screen.getByRole("link", { name: /Payday.*25th of the month/ })).toBeInTheDocument();
    expect(screen.getByText(/\d+ transactions/)).toBeInTheDocument();
    expect(await screen.findByText("Not backed up yet")).toBeInTheDocument();
    expect(screen.getByText("Encrypted file you keep. We'll nudge you after 30 days.")).toBeInTheDocument();
    expect(screen.getByText("Nothing leaves your phone")).toBeInTheDocument();
    expect(screen.queryByText("On-device AI")).not.toBeInTheDocument();
    expect(screen.getByText("Checkzy v1.0.0 · Made in South Africa")).toBeInTheDocument();
  });

  it("changing payday from the 25th to the 1st moves Home to the cycle from the 1st", async () => {
    const user = userEvent.setup();
    const { router } = await settingsWithStatement();
    await user.click(screen.getByRole("link", { name: /Payday/ }));
    await screen.findByRole("heading", { name: "Payday" });
    expect(screen.getByText("25 Oct → 24 Nov")).toBeInTheDocument();

    await user.click(screen.getByRole("radio", { name: "1" }));
    expect(screen.getByText("1 Nov → 30 Nov")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Save payday" }));

    expect(await screen.findByRole("link", { name: /Payday.*1st of the month/ })).toBeInTheDocument();
    await router.navigate({ to: "/" });
    expect(await screen.findByText("1 Nov → 30 Nov")).toBeInTheDocument();
  });

  it("deleting the statement asks first; Cancel keeps it, Delete removes its rows and reschedules reminders", async () => {
    const user = userEvent.setup();
    const { container, reminders } = await settingsWithStatement();
    const replaceAll = vi.spyOn(reminders.scheduler, "replaceAll");
    const bin = screen.getByRole("button", { name: "Delete Capitec · Sep → Nov 2026 statement" });

    await user.click(bin);
    let dialog = screen.getByRole("alertdialog", { name: "Delete this statement?" });
    await user.click(within(dialog).getByRole("button", { name: "Cancel" }));
    expect(screen.getByText("Capitec · Sep → Nov 2026")).toBeInTheDocument();
    expect(await container.transactions.count()).toBeGreaterThan(0);

    await user.click(bin);
    dialog = screen.getByRole("alertdialog", { name: "Delete this statement?" });
    expect(dialog).toHaveAccessibleDescription(/leave Home, Transactions and Subscriptions/);
    await user.click(within(dialog).getByRole("button", { name: "Delete statement" }));

    expect(await screen.findByText(/^Statement deleted\. \d+ transactions removed\.$/)).toBeInTheDocument();
    await waitFor(() => {
      expect(screen.queryByText("Capitec · Sep → Nov 2026")).not.toBeInTheDocument();
    });
    expect(await container.transactions.count()).toBe(0);
    await waitFor(() => {
      expect(replaceAll).toHaveBeenCalled();
    });
  });
});

describe("Back up now", () => {
  it("states the rule and rejects a short passphrase, then a mismatch, before saving anything", async () => {
    const user = userEvent.setup();
    const { saver } = await settingsWithStatement();
    const sheet = await openBackup(user);
    expect(within(sheet).getByText("At least 12 characters. A few random words work well.")).toBeInTheDocument();

    await user.type(within(sheet).getByLabelText("Backup passphrase"), "too short");
    await user.type(within(sheet).getByLabelText("Type it again"), "too short");
    await user.click(within(sheet).getByRole("button", { name: "Choose where to save" }));
    expect(within(sheet).getByRole("alert")).toHaveTextContent("Use at least 12 characters.");
    expect(within(sheet).getByLabelText("Backup passphrase")).toHaveAttribute("aria-invalid", "true");

    await user.clear(within(sheet).getByLabelText("Backup passphrase"));
    await user.type(within(sheet).getByLabelText("Backup passphrase"), PASSPHRASE);
    await user.click(within(sheet).getByRole("button", { name: "Choose where to save" }));
    expect(within(sheet).getByRole("alert")).toHaveTextContent("The two passphrases don't match.");
    expect(saver.files).toHaveLength(0);
  });

  it("saves the file and Settings shows Last backup: today", async () => {
    const user = userEvent.setup();
    const { saver } = await settingsWithStatement();
    const sheet = await openBackup(user);
    await user.type(within(sheet).getByLabelText("Backup passphrase"), PASSPHRASE);
    await user.type(within(sheet).getByLabelText("Type it again"), PASSPHRASE);
    await user.click(within(sheet).getByRole("button", { name: "Choose where to save" }));

    expect(await screen.findByText("Last backup: today", undefined, { timeout: 5_000 })).toBeInTheDocument();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(screen.getByText("Backup saved. Keep the passphrase somewhere safe.")).toBeInTheDocument();
    expect(saver.files).toHaveLength(1);
  });

  it("keeps the sheet open and records nothing when the save dialog is cancelled", async () => {
    const user = userEvent.setup();
    const { container } = await settingsWithStatement({ saver: capturingSaver("cancelled") });
    const sheet = await openBackup(user);
    await user.type(within(sheet).getByLabelText("Backup passphrase"), PASSPHRASE);
    await user.type(within(sheet).getByLabelText("Type it again"), PASSPHRASE);
    await user.click(within(sheet).getByRole("button", { name: "Choose where to save" }));

    expect(await within(sheet).findByText("Not saved. Choose a place to save the backup to finish.", undefined, { timeout: 5_000 })).toBeInTheDocument();
    expect(await container.settings.get(SETTINGS_KEYS.lastBackupAt)).toBeNull();
  });

  it("nudges gently once the last backup is over 30 days old", async () => {
    const container = await createTestContainer({ seed: false, clock });
    await container.statementImporter.importStatement({ bytes: readFixture(FIXTURES.threeMonth) });
    await container.settings.set(SETTINGS_KEYS.lastBackupAt, new Date(2026, 9, 6, 9).toISOString());
    await renderApp("/settings", container);
    expect(await screen.findByText("Last backup: 45 days ago")).toBeInTheDocument();
    expect(screen.getByText(/Time for a fresh backup/)).toBeInTheDocument();
  });
});

describe("Restore", () => {
  async function backupFile(): Promise<{ file: File; rendered: Awaited<ReturnType<typeof settingsWithStatement>> }> {
    const user = userEvent.setup();
    const rendered = await settingsWithStatement();
    const sheet = await openBackup(user);
    await user.type(within(sheet).getByLabelText("Backup passphrase"), PASSPHRASE);
    await user.type(within(sheet).getByLabelText("Type it again"), PASSPHRASE);
    await user.click(within(sheet).getByRole("button", { name: "Choose where to save" }));
    await screen.findByText("Last backup: today", undefined, { timeout: 5_000 });
    const [bytes] = rendered.saver.files;
    if (bytes === undefined) throw new Error("nothing saved");
    return { file: new File([new Uint8Array(bytes)], "checkzy-backup-2026-11-20.checkzy"), rendered };
  }

  async function restoreWith(file: File, passphrase: string) {
    const user = userEvent.setup();
    await user.upload(screen.getByLabelText("Backup file"), file);
    const sheet = await screen.findByRole("dialog", { name: "Restore a backup" });
    expect(sheet).toHaveAccessibleDescription(`From ${file.name}. This replaces everything on this phone with the backup.`);
    await user.type(within(sheet).getByLabelText("Backup passphrase"), passphrase);
    await user.click(within(sheet).getByRole("button", { name: "Restore" }));
    return sheet;
  }

  it("says a file that is not a backup is not one, and changes nothing", async () => {
    const { container } = await settingsWithStatement();
    const before = await container.transactions.count();
    const sheet = await restoreWith(new File([readFixture(FIXTURES.threeMonth)], "statement.pdf"), PASSPHRASE);
    expect(await within(sheet).findByRole("alert")).toHaveTextContent("This file isn't a Checkzy backup. Nothing was changed.");
    expect(await container.transactions.count()).toBe(before);
  });

  it("says the passphrase is wrong and changes nothing", async () => {
    const { file, rendered } = await backupFile();
    const before = await rendered.container.transactions.count();
    const sheet = await restoreWith(file, "wrong horse battery staple");
    expect(await within(sheet).findByRole("alert", undefined, { timeout: 5_000 })).toHaveTextContent("That passphrase is wrong. Nothing was changed.");
    expect(await rendered.container.transactions.count()).toBe(before);
  });

  it("says a damaged file is damaged", async () => {
    const { file, rendered } = await backupFile();
    const bytes = new Uint8Array(await file.arrayBuffer());
    const cut = new File([bytes.slice(0, bytes.length - 40)], file.name);
    const sheet = await restoreWith(cut, PASSPHRASE);
    expect(await within(sheet).findByRole("alert", undefined, { timeout: 5_000 })).toHaveTextContent(/damaged/);
    expect(await rendered.container.transactions.count()).toBeGreaterThan(0);
  });

  it("with the right passphrase brings the data back and opens Home", async () => {
    const { file, rendered } = await backupFile();
    const before = await rendered.container.transactions.count();
    await rendered.container.backupData.replaceAll({ ...(await rendered.container.backupData.exportData()), transactions: [], statements: [] });
    await restoreWith(file, PASSPHRASE);
    await waitFor(
      () => {
        expect(rendered.router.state.location.pathname).toBe("/");
      },
      { timeout: 5_000 },
    );
    expect(await rendered.container.transactions.count()).toBe(before);
  });
});

describe("19 Delete all data", () => {
  it("lists what goes and that it can't be undone; Cancel keeps everything", async () => {
    const user = userEvent.setup();
    const { container, restartApp } = await settingsWithStatement();
    const count = await container.transactions.count();
    await user.click(screen.getByRole("button", { name: "Delete all data" }));
    const dialog = await screen.findByRole("alertdialog", { name: "Delete all Checkzy data?" });
    await waitFor(() => {
      expect(dialog).toHaveAccessibleDescription(
        `This removes ${count.toLocaleString("en-ZA")} transactions, 1 imported statement, your categories and settings from this phone. It can't be undone, because we don't have a copy.`,
      );
    });

    await user.click(within(dialog).getByRole("button", { name: "Cancel" }));
    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
    expect(await container.transactions.count()).toBe(count);
    expect(restartApp).not.toHaveBeenCalled();
  });

  it("Back up first closes it and starts the backup flow", async () => {
    const user = userEvent.setup();
    await settingsWithStatement();
    await user.click(screen.getByRole("button", { name: "Delete all data" }));
    await user.click(await screen.findByRole("button", { name: "Back up first" }));
    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
    expect(await screen.findByRole("dialog", { name: "Back up your data" })).toBeInTheDocument();
  });

  it("Delete everything cancels reminders, erases the data and restarts into onboarding", async () => {
    const user = userEvent.setup();
    const { container, reminders, restartApp } = await settingsWithStatement();
    const replaceAll = vi.spyOn(reminders.scheduler, "replaceAll");
    await user.click(screen.getByRole("button", { name: "Delete all data" }));
    await user.click(await screen.findByRole("button", { name: "Delete everything" }));

    await waitFor(() => {
      expect(restartApp).toHaveBeenCalledOnce();
    });
    expect(replaceAll).toHaveBeenCalledWith([]);
    expect(await container.transactions.count()).toBe(0);
    expect(await container.statements.list()).toEqual([]);
    expect(await container.settings.get(SETTINGS_KEYS.onboardingComplete)).toBeNull();
  });
});
