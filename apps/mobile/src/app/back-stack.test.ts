import { describe, expect, it, vi } from "vitest";
import { createBackStack } from "./back-stack";

describe("createBackStack", () => {
  it("does nothing and reports false when no overlay is open", () => {
    expect(createBackStack().handleBack()).toBe(false);
  });

  it("runs only the most recently opened handler", () => {
    const stack = createBackStack();
    const closeSheet = vi.fn();
    const closeDialog = vi.fn();
    stack.push(closeSheet);
    stack.push(closeDialog);

    expect(stack.handleBack()).toBe(true);

    expect(closeDialog).toHaveBeenCalledOnce();
    expect(closeSheet).not.toHaveBeenCalled();
  });

  it("falls through to the next handler once the top one unregisters", () => {
    const stack = createBackStack();
    const closeSheet = vi.fn();
    stack.push(closeSheet);
    const removeDialog = stack.push(vi.fn());

    removeDialog();
    stack.handleBack();

    expect(closeSheet).toHaveBeenCalledOnce();
    expect(stack.size).toBe(1);
  });

  it("removes only its own entry, even for the same function pushed twice", () => {
    const stack = createBackStack();
    const handler = vi.fn();
    const removeFirst = stack.push(handler);
    stack.push(handler);

    removeFirst();
    removeFirst();

    expect(stack.size).toBe(1);
  });
});
