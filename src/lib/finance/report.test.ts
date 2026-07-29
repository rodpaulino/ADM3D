import { describe, expect, it } from "vitest";
import { monthRange, shiftMonth } from "./report";

describe("monthRange", () => {
  it("returns [first day of month, first day of next month) in UTC", () => {
    const { start, end } = monthRange("2026-07");
    expect(start.toISOString()).toBe("2026-07-01T00:00:00.000Z");
    expect(end.toISOString()).toBe("2026-08-01T00:00:00.000Z");
  });

  it("rolls over into January correctly", () => {
    const { end } = monthRange("2026-12");
    expect(end.toISOString()).toBe("2027-01-01T00:00:00.000Z");
  });
});

describe("shiftMonth", () => {
  it("shifts within the same year", () => {
    expect(shiftMonth("2026-07", -1)).toBe("2026-06");
    expect(shiftMonth("2026-07", 1)).toBe("2026-08");
  });

  it("rolls back across a year boundary", () => {
    expect(shiftMonth("2026-01", -1)).toBe("2025-12");
  });

  it("rolls forward across a year boundary", () => {
    expect(shiftMonth("2025-12", 1)).toBe("2026-01");
  });
});
