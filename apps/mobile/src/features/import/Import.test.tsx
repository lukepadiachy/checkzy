import { StatementImportError, type PdfTextExtractor, type StatementPage } from "@checkzy/core";
import { FIXTURE_PASSWORD, FIXTURES, readFixture } from "@checkzy/statement-parsers/testing";
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeAll, describe, expect, it, vi } from "vitest";
import {
  createTestContainer,
  fakeSharedStatements,
  fixtureFile,
  nodePdfTextExtractor,
  preloadFixturePages,
  renderApp,
} from "../../app/test-utils";

/* Synthetic statements only (packages/statement-parsers/fixtures): invented people, merchants and amounts. */

const SLOW = { timeout: 5000 };

// pdfjs's cold start (worker module, canvas) is paid here once, not inside a 5 s test; slow CI runners need the longer hook timeout.
beforeAll(() => preloadFixturePages([FIXTURES.threeMonth, FIXTURES.octoberOverlap, FIXTURES.share, FIXTURES.otherBank, FIXTURES.scanned, FIXTURES.totalsMismatch, FIXTURES.fnb]), 30_000);

function pdfInput(): HTMLInputElement {
  return screen.getByLabelText<HTMLInputElement>("Statement PDF");
}

async function openImport(container?: Awaited<ReturnType<typeof createTestContainer>>) {
  const app = await renderApp("/import", container ?? (await createTestContainer({ seed: false })));
  await screen.findByRole("heading", { level: 1, name: "Import statement" });
  return app;
}

async function importFixture(user: ReturnType<typeof userEvent.setup>, name: string) {
  await user.upload(pdfInput(), fixtureFile(name));
}

describe("05 Import statement", () => {
  it("offers Browse files, lists Capitec and FNB as supported and the coming-soon banks", async () => {
    const user = userEvent.setup();
    await openImport();
    const click = vi.spyOn(pdfInput(), "click");

    await user.click(screen.getByRole("button", { name: "Browse files" }));

    expect(click).toHaveBeenCalledOnce();
    expect(pdfInput()).toHaveAttribute("accept", "application/pdf");
    expect(screen.getAllByText("Supported").map((badge) => badge.previousElementSibling?.textContent)).toEqual(["Capitec", "FNB"]);
    expect(within(screen.getByRole("list", { name: "Coming soon" })).getAllByRole("listitem")).toHaveLength(5);
    expect(screen.getByText("Read on your phone. Nothing is uploaded.")).toBeInTheDocument();
  });

  it("back returns Home", async () => {
    const user = userEvent.setup();
    const { router } = await openImport();

    await user.click(screen.getByRole("button", { name: "Back to Home" }));

    await waitFor(() => {
      expect(router.state.location.pathname).toBe("/");
    });
  });
});

describe("importing a 3-month statement from the file picker", () => {
  it("shows the steps, then Sharp, all imported with the count, range and totals", async () => {
    const user = userEvent.setup();
    const extractor = heldExtractor();
    const { container } = await openImport(await createTestContainer({ seed: false, pdfTextExtractor: extractor }));

    await importFixture(user, FIXTURES.threeMonth);

    expect(await screen.findByRole("heading", { level: 1, name: "Checking your statement…" })).toBeInTheDocument();
    expect(screen.getByText(/capitec-3-month\.fake\.pdf · \d+ KB/)).toBeInTheDocument();
    expect(screen.getByRole("progressbar", { name: "Import progress" })).toBeInTheDocument();
    const steps = within(screen.getByRole("list")).getAllByRole("listitem");
    ["Reading statement", "Finding transactions", "Categorising", "Checking for subscriptions"].forEach((label, index) => {
      expect(steps[index]).toHaveTextContent(new RegExp(`^${label}`));
    });
    extractor.release();

    expect(await screen.findByRole("heading", { level: 1, name: "Sharp, all imported." }, SLOW)).toBeInTheDocument();
    const saved = await container.transactions.count();
    expect(screen.getByText(`${String(saved)} transactions · 1 Sep → 30 Nov 2026 · Capitec`)).toBeInTheDocument();
    expect(screen.getByText("Money in")).toBeInTheDocument();
    expect(screen.getByText("Money out")).toBeInTheDocument();
    expect(screen.getByText("Capitec fees")).toBeInTheDocument();
    expect(screen.getByText("Auto-categorised")).toBeInTheDocument();
    expect(await container.statements.list()).toHaveLength(1);
  });

  it("the transactions that need a category open on Transactions with the Needs a category chip on", async () => {
    const user = userEvent.setup();
    const { router } = await openImport();
    await importFixture(user, FIXTURES.threeMonth);
    await screen.findByRole("heading", { level: 1, name: "Sharp, all imported." }, SLOW);

    await user.click(screen.getByRole("link", { name: /need a category/ }));

    expect(await screen.findByRole("heading", { level: 1, name: "Transactions" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /^Needs a category \(\d+\)$/ })).toHaveAttribute("aria-pressed", "true");
    expect(router.state.location.search).toEqual({ filter: "needs-category" });
    const rows = await screen.findAllByText("Needs a category", { selector: "span" });
    expect(rows.length).toBeGreaterThan(0);
  });

  it("Go to Home lands on Home with the imported transactions", async () => {
    const user = userEvent.setup();
    const { router } = await openImport();
    await importFixture(user, FIXTURES.threeMonth);
    await screen.findByRole("heading", { level: 1, name: "Sharp, all imported." }, SLOW);

    await user.click(screen.getByRole("button", { name: "Go to Home" }));

    expect(await screen.findByRole("heading", { level: 2, name: "Safe to spend" })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe("/");
  });

  // CHE-16: Home's cached "empty" summary used to show for a moment after Go to Home, while it refetched.
  it("Go to Home after an import never shows the stale empty Home", async () => {
    const user = userEvent.setup();
    const { queryClient } = await renderApp("/", await createTestContainer({ seed: false }));
    await user.click(await screen.findByRole("button", { name: "Import statement" }));
    await importFixture(user, FIXTURES.threeMonth);
    await screen.findByRole("heading", { level: 1, name: "Sharp, all imported." }, SLOW);
    await waitFor(() => {
      expect(queryClient.isFetching()).toBe(0);
    });

    // The refetch is quick here, so watch every DOM change rather than poll for the stale state.
    let sawEmptyHome = false;
    const observer = new MutationObserver(() => {
      if (document.body.textContent.includes("Nothing to check yet")) sawEmptyHome = true;
    });
    observer.observe(document.body, { childList: true, subtree: true, characterData: true });

    await user.click(screen.getByRole("button", { name: "Go to Home" }));

    expect(await screen.findByRole("heading", { level: 2, name: "Safe to spend" })).toBeInTheDocument();
    observer.disconnect();
    expect(sawEmptyHome).toBe(false);
  });

  it("makes no network request (works offline)", async () => {
    const user = userEvent.setup();
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    await openImport();

    await importFixture(user, FIXTURES.threeMonth);

    await screen.findByRole("heading", { level: 1, name: "Sharp, all imported." }, SLOW);
    expect(fetchSpy).not.toHaveBeenCalled();
  });
});

describe("importing an FNB statement", () => {
  it("shows it as FNB with its own fees, and refuses the same file again", async () => {
    const user = userEvent.setup();
    const { container } = await openImport();

    await importFixture(user, FIXTURES.fnb);

    await screen.findByRole("heading", { level: 1, name: "Sharp, all imported." }, SLOW);
    const saved = await container.transactions.count();
    expect(screen.getByText(`${String(saved)} transactions · 1 Nov → 30 Nov 2026 · FNB`)).toBeInTheDocument();
    expect(screen.getByText("FNB fees").parentElement).toHaveTextContent("R136.40");

    await user.click(screen.getByRole("button", { name: "Go to Home" }));
    await user.click(await screen.findByRole("button", { name: "Import statement" }));
    await importFixture(user, FIXTURES.fnb);

    expect(await screen.findByRole("heading", { level: 1, name: "You've already imported this one" }, SLOW)).toBeInTheDocument();
    expect(screen.getByText(/^FNB · 1 Nov → 30 Nov 2026 was imported/)).toBeInTheDocument();
    expect(await container.transactions.count()).toBe(saved);
  });
});

describe("the same statement twice", () => {
  it("shows You've already imported this one and adds no rows", async () => {
    const user = userEvent.setup();
    const { container } = await openImport();
    await importFixture(user, FIXTURES.threeMonth);
    await screen.findByRole("heading", { level: 1, name: "Sharp, all imported." }, SLOW);
    const before = await container.transactions.count();
    await user.click(screen.getByRole("button", { name: "Go to Home" }));
    await user.click(await screen.findByRole("button", { name: "Import statement" }));

    await importFixture(user, FIXTURES.threeMonth);

    expect(await screen.findByRole("heading", { level: 1, name: "You've already imported this one" }, SLOW)).toBeInTheDocument();
    expect(screen.getByText(/Capitec · 1 Sep → 30 Nov 2026 was imported on \d+ \w{3}\. Nothing new in this file\./)).toBeInTheDocument();
    expect(await container.transactions.count()).toBe(before);
    expect(await container.statements.list()).toHaveLength(1);
  });

  it("a 1-month statement inside an imported 3-month one adds nothing", async () => {
    const user = userEvent.setup();
    const { container } = await openImport();
    await importFixture(user, FIXTURES.threeMonth);
    await screen.findByRole("heading", { level: 1, name: "Sharp, all imported." }, SLOW);
    const before = await container.transactions.count();
    await user.click(screen.getByRole("button", { name: "Go to Home" }));
    await user.click(await screen.findByRole("button", { name: "Import statement" }));

    await importFixture(user, FIXTURES.octoberOverlap);

    expect(await screen.findByRole("heading", { level: 1, name: "You've already imported this one" }, SLOW)).toBeInTheDocument();
    expect(screen.getByText(/Every transaction in this file is already in Checkzy/)).toBeInTheDocument();
    expect(await container.transactions.count()).toBe(before);
  });
});

describe("a password-protected statement", () => {
  it("asks for the password, says a wrong one did not work, then imports with the right one", async () => {
    const user = userEvent.setup();
    const { container } = await openImport();

    await importFixture(user, FIXTURES.password);

    expect(await screen.findByRole("heading", { level: 1, name: "This statement is password-protected" }, SLOW)).toBeInTheDocument();
    const unlock = screen.getByRole("button", { name: "Unlock and import" });
    expect(unlock).toBeDisabled();

    await user.type(screen.getByLabelText("PDF password"), "not-it");
    await user.click(unlock);
    expect(await screen.findByRole("alert", {}, SLOW)).toHaveTextContent("That password didn't work");
    expect(screen.getByLabelText("PDF password")).toHaveValue("");

    await user.type(screen.getByLabelText("PDF password"), FIXTURE_PASSWORD);
    await user.click(screen.getByRole("button", { name: "Unlock and import" }));

    expect(await screen.findByRole("heading", { level: 1, name: "Sharp, all imported." }, SLOW)).toBeInTheDocument();
    const everything = JSON.stringify([
      await container.statements.list(),
      (await container.transactions.listNewestFirst({ limit: 1000, after: null })).items,
      await container.settings.get("pdfPassword"),
    ]);
    expect(everything).not.toContain(FIXTURE_PASSWORD);
  });
});

describe("files Checkzy can't read yet", () => {
  it.each([
    ["another bank's statement", FIXTURES.otherBank],
    ["a scanned image", FIXTURES.scanned],
  ])("%s shows We can't read this file yet, and another file can be chosen", async (_name, fixture) => {
    const user = userEvent.setup();
    const { container } = await openImport();

    await importFixture(user, fixture);

    expect(await screen.findByRole("heading", { level: 1, name: "We can't read this file yet" }, SLOW)).toBeInTheDocument();
    const click = vi.spyOn(pdfInput(), "click");
    await user.click(screen.getByRole("button", { name: "Choose a different file" }));
    expect(click).toHaveBeenCalledOnce();
    expect(await container.statements.list()).toHaveLength(0);
  });

  it("totals that don't add up save nothing", async () => {
    const user = userEvent.setup();
    const { container } = await openImport();

    await importFixture(user, FIXTURES.totalsMismatch);

    expect(await screen.findByRole("heading", { level: 1, name: "This statement didn't add up" }, SLOW)).toBeInTheDocument();
    expect(await container.transactions.count()).toBe(0);
  });
});

/** Holds the PDF reading open until the test lets it finish. */
function heldExtractor(): PdfTextExtractor & { release: () => void } {
  let release: () => void = () => undefined;
  return {
    release: () => {
      release();
    },
    extract(bytes, options) {
      return new Promise<readonly StatementPage[]>((resolve, reject) => {
        options?.signal?.addEventListener("abort", () => {
          reject(new StatementImportError("cancelled", "cancelled"));
        });
        release = () => {
          nodePdfTextExtractor.extract(bytes, options).then(resolve, reject);
        };
      });
    },
  };
}

describe("cancelling", () => {
  it("Cancel mid-import saves nothing and returns to Import statement", async () => {
    const user = userEvent.setup();
    const extractor = heldExtractor();
    const { container } = await openImport(await createTestContainer({ seed: false, pdfTextExtractor: extractor }));
    await importFixture(user, FIXTURES.threeMonth);
    await screen.findByRole("heading", { level: 1, name: "Checking your statement…" });

    await user.click(screen.getByRole("button", { name: "Cancel" }));
    extractor.release();

    expect(await screen.findByRole("heading", { level: 1, name: "Import statement" })).toBeInTheDocument();
    await new Promise((resolve) => setTimeout(resolve, 300));
    expect(await container.transactions.count()).toBe(0);
    expect(await container.statements.list()).toHaveLength(0);
  });

  it("the Android back button cancels too", async () => {
    const user = userEvent.setup();
    const extractor = heldExtractor();
    const { container, backStack } = await openImport(await createTestContainer({ seed: false, pdfTextExtractor: extractor }));
    await importFixture(user, FIXTURES.threeMonth);
    await screen.findByRole("heading", { level: 1, name: "Checking your statement…" });

    expect(backStack.handleBack()).toBe(true);

    expect(await screen.findByRole("heading", { level: 1, name: "Import statement" })).toBeInTheDocument();
    expect(await container.transactions.count()).toBe(0);
  });
});

describe("Share to Checkzy", () => {
  it("a PDF shared from another app opens the import and imports it", async () => {
    const shared = fakeSharedStatements();
    const { router } = await renderApp("/", await createTestContainer({ seed: false, sharedStatements: shared }));
    await screen.findByRole("heading", { level: 1, name: "Nothing to check yet" });
    const bytes = readFixture(FIXTURES.share);

    shared.share({
      kind: "file",
      file: { name: FIXTURES.share, sizeBytes: bytes.byteLength, readBytes: () => Promise.resolve(bytes.slice().buffer) },
    });

    expect(await screen.findByRole("heading", { level: 1, name: "Sharp, all imported." }, SLOW)).toBeInTheDocument();
    expect(router.state.location.pathname).toBe("/import");
    expect(screen.getByText(/1 Nov → 30 Nov 2026 · Capitec/)).toBeInTheDocument();
  });

  it("a shared file Android turned away shows We can't read this file yet", async () => {
    const shared = fakeSharedStatements();
    await renderApp("/", await createTestContainer({ seed: false, sharedStatements: shared }));
    await screen.findByRole("heading", { level: 1, name: "Nothing to check yet" });

    shared.share({ kind: "rejected", reason: "not-pdf" });

    expect(await screen.findByRole("heading", { level: 1, name: "We can't read this file yet" })).toBeInTheDocument();
  });
});
