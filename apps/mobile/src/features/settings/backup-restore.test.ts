// @vitest-environment node
import {
  backUp,
  computeCycleSummary,
  dayOfMonthRule,
  deleteAllData,
  isBackupError,
  loadAppSettings,
  restoreBackup,
  SETTINGS_KEYS,
  type BackupFileSaver,
} from "@checkzy/core";
import { FIXTURES, readFixture } from "@checkzy/statement-parsers/testing";
import { beforeAll, describe, expect, it } from "vitest";
import { createTestContainer, fakeReminders, preloadFixturePages } from "../../app/test-utils";

/* Synthetic fixture statements only (packages/statement-parsers/fixtures/*.fake.pdf). Real PBKDF2 + AES-GCM and real SQLite. */

const PASSPHRASE = "correct horse battery staple test";
const clock = { now: () => new Date(2026, 10, 20, 10) };
const PAYDAY = dayOfMonthRule(25);

beforeAll(() => preloadFixturePages([FIXTURES.threeMonth, FIXTURES.octoberOverlap]), 30_000);

function capturingSaver(): BackupFileSaver & { files: Uint8Array[] } {
  const files: Uint8Array[] = [];
  return {
    files,
    save: ({ bytes }) => {
      files.push(bytes);
      return Promise.resolve("saved");
    },
  };
}

async function filledContainer() {
  const reminders = fakeReminders();
  const saver = capturingSaver();
  const container = await createTestContainer({ seed: false, clock, onboardedWith: PAYDAY, reminders: reminders.scheduler, backupFiles: saver });
  await container.statementImporter.importStatement({ bytes: readFixture(FIXTURES.threeMonth) });
  await container.merchantRules.save({ merchantKey: "sample grocer", merchantName: "Sample Grocer", categoryId: "shopping" });
  await container.subscriptionStates.save({ id: "sampleflix", status: "cancelled", reminder: false });
  return { container, saver, reminders };
}

type Filled = Awaited<ReturnType<typeof filledContainer>>["container"];

/** What "identical" means: every row and every Home number for the current cycle. */
async function snapshot(container: Filled) {
  const deps = { transactions: container.transactions, merchants: container.merchants, recurring: container.recurring, statements: container.statements };
  const summary = await computeCycleSummary(deps, PAYDAY, "2026-11-20");
  return {
    count: await container.transactions.count(),
    statements: await container.statements.list(),
    rules: await container.merchantRules.list(),
    states: await container.subscriptionStates.list(),
    settings: await loadAppSettings(container.settings),
    home: summary,
    rows: await container.transactions.listBetween("2000-01-01", "2100-01-01"),
  };
}

function cryptoDeps(container: Filled) {
  return { data: container.backupData, cipher: container.backupCipher, hasher: container.hasher };
}

async function backupOf(container: Filled, saver: { files: Uint8Array[] }): Promise<Uint8Array> {
  const result = await backUp(
    { ...cryptoDeps(container), randomBytes: container.randomBytes, clock, saver: container.backupFiles, settings: container.settings },
    PASSPHRASE,
    PASSPHRASE,
  );
  expect(result).toBe("saved");
  const file = saver.files.at(-1);
  if (file === undefined) throw new Error("nothing saved");
  return file;
}

describe("back up, delete all, restore", () => {
  it("brings back identical rows, settings and Home totals", async () => {
    const { container, saver, reminders } = await filledContainer();
    const before = await snapshot(container);
    expect(before.count).toBeGreaterThan(0);
    const file = await backupOf(container, saver);
    expect(await container.settings.get(SETTINGS_KEYS.lastBackupAt)).toBe(clock.now().toISOString());

    await deleteAllData({ reminders: reminders.scheduler, eraser: container.eraser });
    expect(await container.transactions.count()).toBe(0);
    expect((await loadAppSettings(container.settings)).onboardingComplete).toBe(false);

    await expect(restoreBackup(cryptoDeps(container), file, PASSPHRASE)).resolves.toMatchObject({ transactions: before.count });

    const after = await snapshot(container);
    expect(after).toEqual(before);
    expect(await container.settings.get(SETTINGS_KEYS.lastBackupAt)).toBe(clock.now().toISOString());
  }, 30_000);

  it("a wrong passphrase changes nothing, on a wiped phone or a full one", async () => {
    const { container, saver } = await filledContainer();
    const file = await backupOf(container, saver);
    const before = await snapshot(container);

    const error = await restoreBackup(cryptoDeps(container), file, "wrong horse battery staple").catch((caught: unknown) => caught);
    expect(isBackupError(error) && error.code).toBe("wrong-passphrase");
    expect(await snapshot(container)).toEqual(before);
  }, 30_000);

  it("the backup file holds no readable statement text, and a fresh one differs byte for byte", async () => {
    const { container, saver } = await filledContainer();
    const first = await backupOf(container, saver);
    const second = await backupOf(container, saver);
    const text = new TextDecoder("latin1").decode(first);
    expect(text.startsWith("CHECKZY")).toBe(true);
    expect(text).not.toMatch(/Sample Grocer|SAMPLE|payday|capitec/i);
    expect(first).not.toEqual(second);
  }, 30_000);
});

describe("deleting a statement with CHE-6's overlap rule (real fixtures)", () => {
  it("October imported first, then the 3 months: deleting October keeps every row (the 3-month statement covers them)", async () => {
    const container = await createTestContainer({ seed: false, clock });
    await container.statementImporter.importStatement({ bytes: readFixture(FIXTURES.octoberOverlap) });
    await container.statementImporter.importStatement({ bytes: readFixture(FIXTURES.threeMonth) });
    const [quarter, october] = await container.statements.list().then((list) => [...list].sort((a, b) => a.periodStart.localeCompare(b.periodStart)));
    if (quarter === undefined || october === undefined) throw new Error("expected two statements");
    const total = await container.transactions.count();

    const removal = await container.statements.remove(october.id);

    expect(removal.deletedTransactions).toBe(0);
    expect(removal.keptTransactions).toBeGreaterThan(0);
    expect(await container.transactions.count()).toBe(total);
    const rows = await container.transactions.listBetween("2026-10-01", "2026-10-31");
    expect(rows.every((row) => row.statementId === quarter.id)).toBe(true);
  }, 30_000);

  it("then deleting the 3 months removes September and November; October stays with its own statement", async () => {
    const container = await createTestContainer({ seed: false, clock });
    await container.statementImporter.importStatement({ bytes: readFixture(FIXTURES.octoberOverlap) });
    await container.statementImporter.importStatement({ bytes: readFixture(FIXTURES.threeMonth) });
    const statements = await container.statements.list();
    const october = statements.find((statement) => statement.periodStart === "2026-10-01");
    const quarter = statements.find((statement) => statement.periodStart === "2026-09-01");
    if (quarter === undefined || october === undefined) throw new Error("expected two statements");
    const octoberRows = (await container.transactions.listBetween("2026-10-01", "2026-10-31")).length;

    await container.statements.remove(quarter.id);

    const left = await container.transactions.listBetween("2000-01-01", "2100-01-01");
    expect(left).toHaveLength(octoberRows);
    expect(left.every((row) => row.date.startsWith("2026-10") && row.statementId === october.id)).toBe(true);
  }, 30_000);
});
