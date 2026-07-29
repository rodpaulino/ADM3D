export interface PricingBomItem {
  quantityUsed: number;
  material: {
    purchasePrice: number;
    totalQuantityPurchased: number;
  };
}

export interface PricingPrinter {
  powerKw: number;
  maintenanceCostPerHour: number;
}

export interface PricingCompanySettings {
  kwhPrice: number;
  makerHourlyRate: number;
  defaultProfitMarginPct: number;
  defaultTaxPct: number;
}

export interface PricingInputs {
  bomItems: PricingBomItem[];
  printTimeMinutes: number;
  postProcessingTimeMinutes: number;
  /** null quando o produto nao tem impressora padrao selecionada — custo de energia e
   * depreciacao ficam zerados ate o maker escolher uma. */
  printer: PricingPrinter | null;
  company: PricingCompanySettings;
  /** null usa o padrao da empresa (company.defaultProfitMarginPct/defaultTaxPct). */
  profitMarginPct: number | null;
  taxPct: number | null;
}

export interface PricingBreakdown {
  materialsCost: number;
  energyCost: number;
  depreciationCost: number;
  laborCost: number;
  totalProductionCost: number;
  effectiveMarginPct: number;
  effectiveTaxPct: number;
  suggestedMinPrice: number;
}

/**
 * Motor de precificacao (Secao 4 dos requisitos):
 *   custo_insumos      = Sum (material.purchasePrice / material.totalQuantityPurchased) * bom.quantityUsed
 *   custo_energia      = printer.powerKw * kwhPrice * (printTimeMinutes / 60)
 *   custo_depreciacao  = printer.maintenanceCostPerHour * (printTimeMinutes / 60)
 *   custo_mao_de_obra  = makerHourlyRate * (postProcessingTimeMinutes / 60)
 *   custo_total        = custo_insumos + custo_energia + custo_depreciacao + custo_mao_de_obra
 *   preco_minimo       = custo_total * (1 + margem/100) * (1 + taxas/100)
 *
 * Funcao pura (sem I/O) para poder ser reutilizada no server (breakdown inicial da pagina) e
 * no client (recalculo ao vivo enquanto o maker ajusta impressora/margem/taxa).
 */
export function calculateProductCost(inputs: PricingInputs): PricingBreakdown {
  const materialsCost = inputs.bomItems.reduce((sum, item) => {
    const unitCost =
      item.material.totalQuantityPurchased > 0
        ? item.material.purchasePrice / item.material.totalQuantityPurchased
        : 0;
    return sum + unitCost * item.quantityUsed;
  }, 0);

  const printHours = inputs.printTimeMinutes / 60;
  const postProcessingHours = inputs.postProcessingTimeMinutes / 60;

  const energyCost = inputs.printer ? inputs.printer.powerKw * inputs.company.kwhPrice * printHours : 0;
  const depreciationCost = inputs.printer ? inputs.printer.maintenanceCostPerHour * printHours : 0;
  const laborCost = inputs.company.makerHourlyRate * postProcessingHours;

  const totalProductionCost = materialsCost + energyCost + depreciationCost + laborCost;

  const effectiveMarginPct = inputs.profitMarginPct ?? inputs.company.defaultProfitMarginPct;
  const effectiveTaxPct = inputs.taxPct ?? inputs.company.defaultTaxPct;

  const suggestedMinPrice =
    totalProductionCost * (1 + effectiveMarginPct / 100) * (1 + effectiveTaxPct / 100);

  return {
    materialsCost,
    energyCost,
    depreciationCost,
    laborCost,
    totalProductionCost,
    effectiveMarginPct,
    effectiveTaxPct,
    suggestedMinPrice,
  };
}
