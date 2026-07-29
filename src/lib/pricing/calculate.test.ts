import { describe, expect, it } from "vitest";
import { calculateProductCost } from "./calculate";

const baseCompany = {
  kwhPrice: 0.95,
  makerHourlyRate: 35,
  defaultProfitMarginPct: 40,
  defaultTaxPct: 6,
};

describe("calculateProductCost", () => {
  it("matches the worked example from the spec (R$70/1000g, 150g used -> R$10.50)", () => {
    const result = calculateProductCost({
      bomItems: [
        { quantityUsed: 150, material: { purchasePrice: 70, totalQuantityPurchased: 1000 } },
      ],
      printTimeMinutes: 270,
      postProcessingTimeMinutes: 30,
      printer: { powerKw: 0.35, maintenanceCostPerHour: 0.6 },
      company: baseCompany,
      profitMarginPct: null,
      taxPct: null,
    });

    expect(result.materialsCost).toBeCloseTo(10.5, 6);
  });

  it("sums multiple BOM lines", () => {
    const result = calculateProductCost({
      bomItems: [
        { quantityUsed: 150, material: { purchasePrice: 70, totalQuantityPurchased: 1000 } },
        { quantityUsed: 2, material: { purchasePrice: 45, totalQuantityPurchased: 100 } },
      ],
      printTimeMinutes: 0,
      postProcessingTimeMinutes: 0,
      printer: null,
      company: baseCompany,
      profitMarginPct: null,
      taxPct: null,
    });

    // 10.5 (filament) + 0.9 (2 magnets @ 0.45 each)
    expect(result.materialsCost).toBeCloseTo(11.4, 6);
  });

  it("zeroes energy and depreciation when no printer is selected", () => {
    const result = calculateProductCost({
      bomItems: [],
      printTimeMinutes: 600,
      postProcessingTimeMinutes: 0,
      printer: null,
      company: baseCompany,
      profitMarginPct: null,
      taxPct: null,
    });

    expect(result.energyCost).toBe(0);
    expect(result.depreciationCost).toBe(0);
  });

  it("charges labor only for post-processing time, not print time", () => {
    const result = calculateProductCost({
      bomItems: [],
      printTimeMinutes: 600,
      postProcessingTimeMinutes: 60,
      printer: null,
      company: baseCompany,
      profitMarginPct: null,
      taxPct: null,
    });

    expect(result.laborCost).toBeCloseTo(35, 6); // 1h * R$35/h, printTime does not count
  });

  it("falls back to the company defaults when product overrides are null", () => {
    const result = calculateProductCost({
      bomItems: [],
      printTimeMinutes: 0,
      postProcessingTimeMinutes: 0,
      printer: null,
      company: baseCompany,
      profitMarginPct: null,
      taxPct: null,
    });

    expect(result.effectiveMarginPct).toBe(40);
    expect(result.effectiveTaxPct).toBe(6);
  });

  it("uses the product override instead of the company default when provided", () => {
    const result = calculateProductCost({
      bomItems: [],
      printTimeMinutes: 0,
      postProcessingTimeMinutes: 0,
      printer: null,
      company: baseCompany,
      profitMarginPct: 100,
      taxPct: 0,
    });

    expect(result.effectiveMarginPct).toBe(100);
    expect(result.effectiveTaxPct).toBe(0);
  });

  it("applies margin and tax multiplicatively (not additively) on top of total cost", () => {
    const result = calculateProductCost({
      bomItems: [{ quantityUsed: 1000, material: { purchasePrice: 100, totalQuantityPurchased: 1000 } }],
      printTimeMinutes: 0,
      postProcessingTimeMinutes: 0,
      printer: null,
      company: baseCompany,
      profitMarginPct: 50,
      taxPct: 10,
    });

    // custo total = 100; preco = 100 * 1.5 * 1.1 = 165
    expect(result.totalProductionCost).toBeCloseTo(100, 6);
    expect(result.suggestedMinPrice).toBeCloseTo(165, 6);
  });
});
