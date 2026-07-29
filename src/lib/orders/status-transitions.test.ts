import { describe, expect, it } from "vitest";
import { isTransitionAllowed, nextStatusOptions } from "./status-transitions";

describe("isTransitionAllowed", () => {
  it("allows the happy path in order", () => {
    expect(isTransitionAllowed("QUOTE", "APPROVED")).toBe(true);
    expect(isTransitionAllowed("APPROVED", "PRINT_QUEUE")).toBe(true);
    expect(isTransitionAllowed("PRINT_QUEUE", "POST_PROCESSING")).toBe(true);
    expect(isTransitionAllowed("POST_PROCESSING", "READY")).toBe(true);
    expect(isTransitionAllowed("READY", "SHIPPED")).toBe(true);
  });

  it("allows cancellation from any non-terminal status", () => {
    for (const status of [
      "QUOTE",
      "APPROVED",
      "PRINT_QUEUE",
      "POST_PROCESSING",
      "READY",
    ] as const) {
      expect(isTransitionAllowed(status, "CANCELLED")).toBe(true);
    }
  });

  it("rejects skipping a step", () => {
    expect(isTransitionAllowed("QUOTE", "SHIPPED")).toBe(false);
    expect(isTransitionAllowed("APPROVED", "READY")).toBe(false);
  });

  it("rejects moving backwards", () => {
    expect(isTransitionAllowed("APPROVED", "QUOTE")).toBe(false);
    expect(isTransitionAllowed("SHIPPED", "READY")).toBe(false);
  });

  it("treats SHIPPED and CANCELLED as terminal", () => {
    expect(nextStatusOptions("SHIPPED")).toEqual([]);
    expect(nextStatusOptions("CANCELLED")).toEqual([]);
  });
});
