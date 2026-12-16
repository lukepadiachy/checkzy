import { DEFAULT_PAYDAY_RULE, type Clock } from "@checkzy/core";
import { FIXTURES, readFixture } from "@checkzy/statement-parsers/testing";
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeAll, describe, expect, it } from "vitest";
import { homeSampleTransactions } from "../../app/dev/home-sample";
import { createTestContainer, fixtureFile, preloadFixturePages, renderApp } from "../../app/test-utils";

/* Synthetic statements only: capitec-3-month (1 Sep to 30 Nov 2026) and capitec-1-month-overlap (October 2026). */

const SLOW = { timeout: 5000 };
const HINT = { name: /Your statement ends/ };

beforeAll(() => preloadFixturePages([FIXTURES.threeMonth, FIXTURES.octoberOverlap]), 30_000);

const clockAt = (date: Date): Clock => ({ now: () => date });

/** Payday the 25th (the default), with these synthetic statements already imported. */
async function homeWithStatements(today: Date, fixtures: readonly string[]) {
  const container = await createTestContainer({ seed: false, clock: clockAt(today) });
  for (const name of fixtures) await container.statementImporter.importStatement({ bytes: readFixture(name) });
  return renderApp("/", container, { staleTime: Number.POSITIVE_INFINITY });
}

describe("Home: the old-statement hint (CHE-14)", () => {
  it("payday 25th, today 16 Dec, statement ends 30 Nov: shows the hint, and Import statement opens Import", async () => {
    const user = userEvent.setup();
    const { router } = await homeWithStatements(new Date(2026, 11, 16, 10), [FIXTURES.threeMonth]);

    const hint = await screen.findByRole("region", HINT);
    expect(within(hint).getByText("Your statement ends 30 Nov.")).toBeInTheDocument();
    expect(within(hint).getByText("Import a newer one for this cycle's full picture.")).toBeInTheDocument();
    await user.click(within(hint).getByRole("button", { name: "Import statement" }));

    expect(router.state.location.pathname).toBe("/import");
  });

  it("no hint when the newest statement ends yesterday", async () => {
    await homeWithStatements(new Date(2026, 11, 1, 10), [FIXTURES.threeMonth]);

    expect(await screen.findByRole("heading", { level: 2, name: "Safe to spend" })).toBeInTheDocument();
    expect(screen.queryByRole("region", HINT)).not.toBeInTheDocument();
  });

  it("no hint when the newest statement ends today", async () => {
    await homeWithStatements(new Date(2026, 10, 30, 10), [FIXTURES.threeMonth]);

    expect(await screen.findByRole("heading", { level: 2, name: "Safe to spend" })).toBeInTheDocument();
    expect(screen.queryByRole("region", HINT)).not.toBeInTheDocument();
  });

  it("no hint for developer-tools sample rows with no statement", async () => {
    const container = await createTestContainer({ seed: false, clock: clockAt(new Date(2026, 11, 16, 10)) });
    await container.transactions.saveAll(homeSampleTransactions({ rule: DEFAULT_PAYDAY_RULE, today: "2026-12-16" }));
    await renderApp("/", container);

    expect(await screen.findByRole("heading", { level: 2, name: "Safe to spend" })).toBeInTheDocument();
    expect(screen.queryByRole("region", HINT)).not.toBeInTheDocument();
  });

  it("goes away after importing a statement that ends today, without a restart", async () => {
    const user = userEvent.setup();
    // Today 30 Nov; October is imported, so the newest statement ends 31 Oct.
    await homeWithStatements(new Date(2026, 10, 30, 10), [FIXTURES.octoberOverlap]);
    const hint = await screen.findByRole("region", HINT);
    expect(within(hint).getByText("Your statement ends 31 Oct.")).toBeInTheDocument();

    await user.click(within(hint).getByRole("button", { name: "Import statement" }));
    await screen.findByRole("heading", { level: 1, name: "Import statement" });
    await user.upload(screen.getByLabelText<HTMLInputElement>("Statement PDF"), fixtureFile(FIXTURES.threeMonth));
    await user.click(await screen.findByRole("button", { name: "Go to Home" }, SLOW));

    expect(await screen.findByRole("heading", { level: 2, name: "Safe to spend" })).toBeInTheDocument();
    await waitFor(() => {
      expect(screen.queryByRole("region", HINT)).not.toBeInTheDocument();
    });
  });
});
