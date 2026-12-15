import { LAST_WORKING_DAY } from "@checkzy/core";
import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { handleBackPress, type BackButtonDeps } from "../../app/back-button";
import { createTestContainer, renderApp } from "../../app/test-utils";
import { previousOnboardingStep } from "./steps";

/** 3 Dec 2026, mid-morning on the phone: the ticket's example date. */
const TICKET_TODAY = new Date(2026, 11, 3, 9, 0);

function firstLaunch(overrides: Parameters<typeof createTestContainer>[0] = {}) {
  return createTestContainer({ seed: false, onboardedWith: null, clock: { now: () => TICKET_TODAY }, ...overrides });
}

async function walkToPayday(user: ReturnType<typeof userEvent.setup>) {
  await user.click(await screen.findByRole("button", { name: "Get started" }));
  await user.click(await screen.findByRole("button", { name: "Sounds good" }));
  await screen.findByRole("heading", { level: 1, name: "When do you get paid?" });
}

async function walkToFirstImport(user: ReturnType<typeof userEvent.setup>) {
  await walkToPayday(user);
  await user.click(screen.getByRole("button", { name: "Continue" }));
  await screen.findByRole("heading", { level: 1, name: "Add your first Capitec statement" });
}

function pdfInput(): HTMLInputElement {
  const input = screen.getByLabelText<HTMLInputElement>("Statement PDF");
  expect(input).toHaveAttribute("type", "file");
  return input;
}

describe("First launch walks me through onboarding", () => {
  it("shows Welcome, then the privacy promise, then payday with the 25th selected", async () => {
    const user = userEvent.setup();
    const { router } = await renderApp("/", await firstLaunch());

    expect(await screen.findByRole("heading", { level: 1, name: "Check where your money goes." })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe("/onboarding");
    // Onboarding has no bottom nav.
    expect(screen.queryByRole("navigation", { name: "Main" })).not.toBeInTheDocument();
    expect(screen.getByText("Step 1 of 4")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Get started" }));
    expect(
      await screen.findByRole("heading", { level: 1, name: "Your statements never leave your phone." }),
    ).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Sounds good" }));
    expect(await screen.findByRole("heading", { level: 1, name: "When do you get paid?" })).toBeInTheDocument();
    expect(screen.getByRole("radio", { name: "25" })).toBeChecked();
    expect(screen.getByRole("radio", { name: "On the 25th of each month" })).toBeChecked();
    expect(screen.getByText(/Your cycle:/)).toHaveTextContent("Your cycle: 25 Nov → 24 Dec");
  });
});

describe("My payday sets the cycle (today is 3 December 2026)", () => {
  it.each([
    ["1", "On the 1st of each month", "1 Dec → 31 Dec"],
    ["31", "On the 31st of each month", "30 Nov → 30 Dec"],
    ["25", "On the 25th of each month", "25 Nov → 24 Dec"],
  ])("choosing day %s reads %s and shows %s", async (day, option, cycle) => {
    const user = userEvent.setup();
    await renderApp("/", await firstLaunch());
    await walkToPayday(user);

    await user.click(screen.getByRole("radio", { name: day }));

    expect(screen.getByRole("radio", { name: option })).toBeChecked();
    expect(screen.getByText(/Your cycle:/)).toHaveTextContent(`Your cycle: ${cycle}`);
  });

  it("the last working day of the month gives 30 Nov → 30 Dec", async () => {
    const user = userEvent.setup();
    await renderApp("/", await firstLaunch());
    await walkToPayday(user);

    await user.click(screen.getByRole("radio", { name: "Last working day of the month" }));

    expect(screen.getByRole("radio", { name: "25" })).not.toBeChecked();
    expect(screen.getByText(/Your cycle:/)).toHaveTextContent("Your cycle: 30 Nov → 30 Dec");
  });

  it("switching back from the last working day restores the chosen day", async () => {
    const user = userEvent.setup();
    await renderApp("/", await firstLaunch());
    await walkToPayday(user);
    await user.click(screen.getByRole("radio", { name: "1" }));
    await user.click(screen.getByRole("radio", { name: "Last working day of the month" }));

    await user.click(screen.getByRole("radio", { name: "On the 1st of each month" }));

    expect(screen.getByRole("radio", { name: "1" })).toBeChecked();
  });

  it("keeps the choice when coming back from the next step", async () => {
    const user = userEvent.setup();
    const { container } = await renderApp("/", await firstLaunch());
    await walkToPayday(user);
    await user.click(screen.getByRole("radio", { name: "Last working day of the month" }));
    await user.click(screen.getByRole("button", { name: "Continue" }));
    await screen.findByRole("heading", { level: 1, name: "Add your first Capitec statement" });
    expect(await container.settings.get("payday")).toBe("last-working-day");

    await user.click(screen.getByRole("button", { name: "Back" }));

    expect(await screen.findByRole("radio", { name: "Last working day of the month" })).toBeChecked();
  });

  it("explains a failed save and stays on the payday screen", async () => {
    const user = userEvent.setup();
    const container = await firstLaunch();
    await renderApp("/", {
      ...container,
      settings: { get: (key) => container.settings.get(key), set: () => Promise.reject(new Error("disk full")) },
    });
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    await walkToPayday(user);

    await user.click(screen.getByRole("button", { name: "Continue" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Couldn't save your payday");
    expect(screen.getByRole("heading", { level: 1, name: "When do you get paid?" })).toBeInTheDocument();
  });
});

describe("Back goes to the previous onboarding step", () => {
  it("the on-screen back on Payday shows the privacy promise again", async () => {
    const user = userEvent.setup();
    await renderApp("/", await firstLaunch());
    await walkToPayday(user);

    await user.click(screen.getByRole("button", { name: "Back" }));

    expect(
      await screen.findByRole("heading", { level: 1, name: "Your statements never leave your phone." }),
    ).toBeInTheDocument();
  });

  it("the Android back button on Payday shows the privacy promise, then Welcome, then exits", async () => {
    const user = userEvent.setup();
    const { router, backStack } = await renderApp("/", await firstLaunch());
    await walkToPayday(user);
    const deps: BackButtonDeps = {
      backStack,
      currentPath: () => router.state.location.pathname,
      historyBack: vi.fn(),
      // What registerBackButton wires on the phone.
      previousStep: () => {
        const previous = previousOnboardingStep(router.state.location.pathname);
        if (previous !== null) void router.navigate({ to: previous, replace: true });
      },
      goHome: vi.fn(),
      exitApp: vi.fn(),
    };

    expect(handleBackPress(true, deps)).toBe("previous-step");
    expect(
      await screen.findByRole("heading", { level: 1, name: "Your statements never leave your phone." }),
    ).toBeInTheDocument();

    expect(handleBackPress(true, deps)).toBe("previous-step");
    expect(await screen.findByRole("heading", { level: 1, name: "Check where your money goes." })).toBeInTheDocument();

    expect(handleBackPress(true, deps)).toBe("exit");
    expect(deps.exitApp).toHaveBeenCalledOnce();
    expect(deps.historyBack).not.toHaveBeenCalled();
  });
});

describe("My choices are remembered", () => {
  it("after finishing with the 25th, a relaunch goes straight to Home and Settings shows it", async () => {
    const user = userEvent.setup();
    const first = await renderApp("/", await firstLaunch());
    await walkToFirstImport(user);
    await user.click(screen.getByRole("button", { name: "Skip for now" }));
    await screen.findByRole("heading", { level: 1, name: "Nothing to check yet" });
    first.unmount();

    // Same database, fresh app: nothing cached in memory.
    const second = await renderApp("/", first.container);

    expect(await screen.findByRole("heading", { level: 1, name: "Nothing to check yet" })).toBeInTheDocument();
    expect(second.router.state.location.pathname).toBe("/");
    expect(screen.queryByRole("button", { name: "Get started" })).not.toBeInTheDocument();

    await user.click(screen.getByRole("link", { name: "Settings" }));
    const money = await screen.findByRole("region", { name: "Your money" });
    expect(within(money).getByText("Payday")).toBeInTheDocument();
    expect(await within(money).findByText("25th of the month")).toBeInTheDocument();
  });

  it("a finished user who lands on an onboarding link is sent Home", async () => {
    const { router } = await renderApp("/onboarding/payday", await createTestContainer({ seed: false }));

    expect(await screen.findByRole("heading", { level: 1, name: "Nothing to check yet" })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe("/");
  });

  it("onboarding left half-way starts again on Welcome", async () => {
    const container = await firstLaunch();
    await container.settings.set("payday", "day:1");

    await renderApp("/settings", container);

    expect(await screen.findByRole("heading", { level: 1, name: "Check where your money goes." })).toBeInTheDocument();
  });

  it("Settings shows the last working day in words", async () => {
    await renderApp("/settings", await createTestContainer({ seed: false, onboardedWith: LAST_WORKING_DAY }));

    expect(await screen.findByText("Last working day of the month")).toBeInTheDocument();
  });
});

describe("I can skip the first import", () => {
  it("Skip for now shows the empty Home with an Import statement button and the cycle", async () => {
    const user = userEvent.setup();
    const { router, container } = await renderApp("/", await firstLaunch());
    await walkToFirstImport(user);

    await user.click(screen.getByRole("button", { name: "Skip for now" }));

    expect(await screen.findByRole("heading", { level: 1, name: "Nothing to check yet" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Import statement" })).toBeInTheDocument();
    expect(screen.getByText("Hey there")).toBeInTheDocument();
    expect(screen.getByText("25 Nov → 24 Dec")).toBeInTheDocument();
    expect(screen.getByRole("navigation", { name: "Main" })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe("/");
    expect(await container.settings.get("onboardingComplete")).toBe("true");
    expect(await container.settings.get("payday")).toBe("day:25");
  });

  it("explains a failed save and stays on the screen", async () => {
    const user = userEvent.setup();
    const container = await firstLaunch();
    const failOnComplete = {
      get: (key: string) => container.settings.get(key),
      set: (key: string, value: string) =>
        key === "onboardingComplete" ? Promise.reject(new Error("disk full")) : container.settings.set(key, value),
    };
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    await renderApp("/", { ...container, settings: failOnComplete });
    await walkToFirstImport(user);

    await user.click(screen.getByRole("button", { name: "Skip for now" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Something went wrong saving your setup");
    expect(screen.getByRole("heading", { level: 1, name: "Add your first Capitec statement" })).toBeInTheDocument();
  });
});

describe("I can import straight away", () => {
  it("Choose PDF opens a PDF-only file picker", async () => {
    const user = userEvent.setup();
    await renderApp("/", await firstLaunch());
    await walkToFirstImport(user);
    const input = pdfInput();
    const click = vi.spyOn(input, "click");

    await user.click(screen.getByRole("button", { name: "Choose PDF" }));

    expect(click).toHaveBeenCalledOnce();
    expect(input).toHaveAttribute("accept", "application/pdf");
  });

  it("a picked PDF finishes onboarding and goes to the importer (stubbed until CHE-6)", async () => {
    const user = userEvent.setup();
    const importStatement = vi.fn(() => Promise.resolve());
    const { container } = await renderApp("/", await firstLaunch({ statementImporter: { importStatement } }));
    await walkToFirstImport(user);

    await user.upload(pdfInput(), new File(["%PDF-1.7"], "statement.pdf", { type: "application/pdf" }));

    expect(await screen.findByRole("heading", { level: 1, name: "Nothing to check yet" })).toBeInTheDocument();
    expect(importStatement).toHaveBeenCalledWith(expect.objectContaining({ name: "statement.pdf", sizeBytes: 8 }));
    expect(screen.getByRole("status")).toHaveTextContent("Got your statement");
    expect(await container.settings.get("onboardingComplete")).toBe("true");
  });

  it("cancelling the picker stays on the screen", async () => {
    const user = userEvent.setup();
    const importStatement = vi.fn(() => Promise.resolve());
    const { container } = await renderApp("/", await firstLaunch({ statementImporter: { importStatement } }));
    await walkToFirstImport(user);

    await user.upload(pdfInput(), []);

    expect(screen.getByRole("heading", { level: 1, name: "Add your first Capitec statement" })).toBeInTheDocument();
    expect(importStatement).not.toHaveBeenCalled();
    expect(await container.settings.get("onboardingComplete")).toBeNull();
  });

  it("Import statement on the empty Home opens the same picker", async () => {
    const user = userEvent.setup();
    const importStatement = vi.fn(() => Promise.resolve());
    await renderApp("/", await createTestContainer({ seed: false, statementImporter: { importStatement } }));
    await screen.findByRole("heading", { level: 1, name: "Nothing to check yet" });
    const input = pdfInput();
    const click = vi.spyOn(input, "click");

    await user.click(screen.getByRole("button", { name: "Import statement" }));
    expect(click).toHaveBeenCalledOnce();

    await user.upload(input, new File(["%PDF"], "march.pdf", { type: "application/pdf" }));
    expect(importStatement).toHaveBeenCalledWith(expect.objectContaining({ name: "march.pdf" }));
    expect(await screen.findByRole("status")).toHaveTextContent("Got your statement");
  });
});
