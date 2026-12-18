import { accountIdOf, type Statement } from "@checkzy/core";
import { FIXTURES, readFixture } from "@checkzy/statement-parsers/testing";
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeAll, describe, expect, it } from "vitest";
import type { Container } from "../../app/container";
import { createTestContainer, preloadFixturePages, renderApp } from "../../app/test-utils";
import { accountNames } from "./accounts";

/* Synthetic statements only: capitec-3-month pays R157.97 on 30 Nov 2026 and fnb-own-transfer receives it. */

const DEC_16 = new Date(2026, 11, 16, 10);

beforeAll(() => preloadFixturePages([FIXTURES.threeMonth, FIXTURES.fnbOwnTransfer]), 30_000);

async function containerWith(fixtures: readonly string[]): Promise<Container> {
  const container = await createTestContainer({ seed: false, clock: { now: () => DEC_16 } });
  for (const name of fixtures) await container.statementImporter.importStatement({ bytes: readFixture(name) });
  return container;
}

const bothBanks = () => containerWith([FIXTURES.threeMonth, FIXTURES.fnbOwnTransfer]);

async function transferRows(container: Container) {
  const rows = (await container.transactions.listBetween("2026-11-30", "2026-11-30")).filter(({ amount }) => Math.abs(amount.cents) === 15_797);
  return { out: rows.find(({ amount }) => amount.cents < 0), received: rows.find(({ amount }) => amount.cents > 0) };
}

describe("Home with two banks", () => {
  it("shows each bank's fees under the total", async () => {
    await renderApp("/", await bothBanks());

    expect((await screen.findByText("FNB")).parentElement).toHaveTextContent("R136.40 over the last 3 months");
    expect(screen.getByText("Capitec").parentElement).toHaveTextContent("over the last 3 months");
  });

  it("names only the bank whose statement is out of date", async () => {
    const container = await bothBanks();
    const capitec = (await container.statements.list()).find(({ bankId }) => bankId === "capitec");
    if (capitec === undefined) throw new Error("expected the Capitec statement");
    await container.statements.save({ ...capitec, id: "newer", fileSha256: null, periodStart: "2026-12-01", periodEnd: "2026-12-15" });
    await renderApp("/", container);

    expect(await screen.findByText("Your FNB statement ends 30 Nov.")).toBeInTheDocument();
  });

  it("says nothing about accounts with one bank", async () => {
    await renderApp("/", await containerWith([FIXTURES.threeMonth]));

    expect(await screen.findByText("Your statement ends 30 Nov.")).toBeInTheDocument();
    expect(screen.queryByText("Capitec")).not.toBeInTheDocument();
  });
});

describe("Transactions with two banks", () => {
  it("filters by account and keeps the category chip", async () => {
    const user = userEvent.setup();
    const { router } = await renderApp("/transactions?filter=transfers", await bothBanks());

    const accounts = await screen.findByRole("group", { name: "Filter by account" });
    expect(within(accounts).getAllByRole("button").map((chip) => chip.textContent)).toEqual(["All accounts", "Capitec", "FNB"]);
    expect((await screen.findAllByRole("link", { name: /Transfers· Capitec/ })).length).toBeGreaterThan(0);
    await user.click(within(accounts).getByRole("button", { name: "FNB" }));

    await waitFor(() => {
      expect(screen.queryByRole("link", { name: /Transfers· Capitec/ })).not.toBeInTheDocument();
    });
    expect(screen.getAllByRole("link", { name: /Transfers· FNB/ }).length).toBeGreaterThan(0);
    expect(router.state.location.search).toMatchObject({ filter: "transfers" });
  });

  it("has no account filter or labels with one bank", async () => {
    await renderApp("/transactions?account=fnb:gone", await containerWith([FIXTURES.threeMonth]));

    expect((await screen.findAllByRole("link", { name: /Sample/ })).length).toBeGreaterThan(0);
    expect(screen.queryByRole("group", { name: "Filter by account" })).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /Capitec/ })).not.toBeInTheDocument();
  });

  it("marks both sides of a transfer, and choosing another category undoes it", async () => {
    const user = userEvent.setup();
    const container = await bothBanks();
    const { out, received } = await transferRows(container);
    expect([...(await container.ownTransfers.find()).keys()].sort()).toEqual([out?.id, received?.id].sort());
    await renderApp(`/transactions/${out?.id ?? ""}`, container);

    expect(await screen.findByText(/Moved to your FNB account, so it isn't counted as spending/)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Change category" }));
    await user.click(await screen.findByRole("radio", { name: "Groceries" }));
    await user.click(screen.getByRole("button", { name: /^Save/ }));

    await waitFor(() => {
      expect(screen.queryByText(/Moved to your FNB account/)).not.toBeInTheDocument();
    });
    expect((await container.ownTransfers.find()).size).toBe(0);
  });
});

describe("Subscriptions with two banks", () => {
  it("lists a debit order paid from both accounts twice and flags it", async () => {
    const user = userEvent.setup();
    await renderApp("/subscriptions", await bothBanks());

    const fromFnb = await screen.findByRole("link", { name: /Sample Life Cover.*Paid from FNB/ });
    expect(screen.getAllByRole("link", { name: /Sample Life Cover/ })).toHaveLength(2);
    expect(fromFnb).toHaveTextContent("Also paid from Capitec. Need both?");
    expect(fromFnb).toHaveTextContent("Possible duplicate");
    await user.click(fromFnb);

    expect(await screen.findByText("Paid from FNB, and also from Capitec")).toBeInTheDocument();
  });
});

describe("Settings with two banks", () => {
  it("groups statements by account, and deleting one leaves the other bank's", async () => {
    const user = userEvent.setup();
    const container = await bothBanks();
    const fnb = (await container.statements.list()).find(({ bankId }) => bankId === "fnb");
    await renderApp("/settings", container);

    expect(await screen.findByRole("heading", { level: 3, name: "Capitec" })).toBeInTheDocument();
    const fnbList = screen.getByRole("list", { name: "FNB statements" });
    expect(within(fnbList).getAllByRole("listitem")).toHaveLength(1);
    await user.click(screen.getByRole("button", { name: "Delete Capitec · Sep → Nov 2026 statement" }));
    await user.click(await screen.findByRole("button", { name: "Delete statement" }));

    await waitFor(async () => {
      expect((await container.statements.list()).map(({ bankId }) => bankId)).toEqual(["fnb"]);
    });
    expect(await container.transactions.count()).toBe(fnb?.transactionCount);
  });
});

describe("accountNames", () => {
  it("numbers two accounts at the same bank", () => {
    const statement = (id: string, accountRef: string): Statement => ({
      id,
      bankId: "capitec",
      accountRef,
      periodStart: "2026-11-01",
      periodEnd: "2026-11-30",
      importedAt: `2026-12-0${id}`,
      fileSha256: null,
      transactionCount: 0,
    });
    const [first, second] = [statement("1", "a"), statement("2", "b")];
    const names = accountNames([second, first]);
    expect(names.nameOf(accountIdOf(first))).toBe("Capitec 1");
    expect(names.nameOfStatement(second.id)).toBe("Capitec 2");
  });
});
