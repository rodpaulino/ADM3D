import { describe, expect, it } from "vitest";
import { productCreateSchema, productUpdateSchema } from "./products";

describe("productUpdateSchema", () => {
  // Regressao do bug encontrado na Fase 5: productInputSchema tinha .default(0)/.default(false)
  // em postProcessingTimeMinutes/trackFinishedStock/finishedStockQuantity. Como
  // productUpdateSchema e esse mesmo schema com .partial(), o Zod continuava preenchendo os
  // defaults mesmo com a chave ausente do payload -- um PATCH so de precificacao resetaria
  // esses tres campos para 0/false em silencio. Os defaults foram removidos do schema base;
  // este teste trava essa regressao especifica.
  it("does not fill in defaults for fields absent from a partial update payload", () => {
    const result = productUpdateSchema.parse({
      profitMarginPct: 35,
      taxPct: null,
      listPrice: 99.9,
    });

    expect(result).not.toHaveProperty("postProcessingTimeMinutes");
    expect(result).not.toHaveProperty("trackFinishedStock");
    expect(result).not.toHaveProperty("finishedStockQuantity");
  });

  it("parses an empty payload to an empty object (nothing to touch)", () => {
    expect(productUpdateSchema.parse({})).toEqual({});
  });

  it("collapses '' or null to null (clear override, fall back to company default)", () => {
    // JSON.parse(JSON.stringify(...)) to accurately simulate what a real HTTP body looks
    // like server-side (JSON.stringify drops undefined-valued keys entirely -- a JS object
    // literal with an explicit `key: undefined` is not an equivalent test double for that).
    const payload = JSON.parse(
      JSON.stringify({ profitMarginPct: "", taxPct: null, listPrice: "" }),
    );
    const result = productUpdateSchema.parse(payload);

    expect(result.profitMarginPct).toBeNull();
    expect(result.taxPct).toBeNull();
    expect(result.listPrice).toBeNull();
  });

  it("leaves margin/tax/price untouched (absent from output) when the key is omitted", () => {
    const payload = JSON.parse(JSON.stringify({ defaultPrinterId: undefined, name: "Vaso" }));
    const result = productUpdateSchema.parse(payload);

    expect(result).not.toHaveProperty("profitMarginPct");
    expect(result).not.toHaveProperty("taxPct");
    expect(result).not.toHaveProperty("listPrice");
    expect(result).not.toHaveProperty("defaultPrinterId");
  });
});

describe("productCreateSchema", () => {
  it("requires the scalar fields the create form always sends, with defaults for BOM/photos", () => {
    const result = productCreateSchema.parse({
      categoryId: "b3b3b3b3-b3b3-4b3b-8b3b-b3b3b3b3b3b3",
      name: "Vaso",
      printTimeMinutes: "270",
      postProcessingTimeMinutes: "30",
      trackFinishedStock: true,
      finishedStockQuantity: "5",
    });

    expect(result.bomItems).toEqual([]);
    expect(result.photoUrls).toEqual([]);
    expect(result.printTimeMinutes).toBe(270);
  });

  it("rejects a non-positive print time", () => {
    const result = productCreateSchema.safeParse({
      categoryId: "b3b3b3b3-b3b3-4b3b-8b3b-b3b3b3b3b3b3",
      name: "Vaso",
      printTimeMinutes: "0",
      postProcessingTimeMinutes: "0",
      trackFinishedStock: false,
      finishedStockQuantity: "0",
    });

    expect(result.success).toBe(false);
  });
});
