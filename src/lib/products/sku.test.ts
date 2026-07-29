import { describe, expect, it } from "vitest";
import { formatSku, suggestCategoryPrefix } from "./sku";

describe("suggestCategoryPrefix", () => {
  it("matches the examples from the spec", () => {
    expect(suggestCategoryPrefix("Decoracao")).toBe("DEC");
    expect(suggestCategoryPrefix("Action Figures")).toBe("ACT");
  });

  it("strips accents before taking the first 3 letters", () => {
    expect(suggestCategoryPrefix("Decoração")).toBe("DEC");
    expect(suggestCategoryPrefix("Peças Industriais")).toBe("PEC");
  });

  it("strips digits/punctuation, keeping letters wherever they occur", () => {
    // Numbers/spaces are dropped char-by-char, not word-by-word: the "D" in "3D" is a
    // letter and survives, so "3D Prints" -> "DPrints" -> "DPR" (not "PRI").
    expect(suggestCategoryPrefix("3D Prints")).toBe("DPR");
    expect(suggestCategoryPrefix("Kits 2.0")).toBe("KIT");
  });

  it("pads short names so the prefix is always 3 chars", () => {
    expect(suggestCategoryPrefix("Ab")).toBe("ABX");
  });
});

describe("formatSku", () => {
  it("zero-pads the sequence to 3 digits", () => {
    expect(formatSku("DEC", 1)).toBe("DEC-001");
    expect(formatSku("DEC", 42)).toBe("DEC-042");
  });

  it("does not truncate sequences with more than 3 digits", () => {
    expect(formatSku("DEC", 1234)).toBe("DEC-1234");
  });
});
