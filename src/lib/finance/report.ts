import type { TenantTx } from "@/lib/db/tenant-client";

export interface ProductFinancialRow {
  productId: string;
  sku: string;
  name: string;
  quantity: number;
  revenue: number;
  cost: number;
  grossProfit: number;
  grossMarginPct: number;
}

export interface FixedExpenseRow {
  id: string;
  description: string;
  amount: number;
}

export interface MonthlyFinancialReport {
  month: string; // "YYYY-MM"
  ordersCount: number;
  revenue: number;
  productionCost: number;
  grossProfit: number;
  grossMarginPct: number;
  estimatedTaxes: number;
  fixedCosts: number;
  netProfit: number;
  netMarginPct: number;
  restockCost: number;
  byProduct: ProductFinancialRow[];
  fixedExpenses: FixedExpenseRow[];
}

const REVENUE_RECOGNIZED_STATUSES = [
  "APPROVED",
  "PRINT_QUEUE",
  "POST_PROCESSING",
  "READY",
  "SHIPPED",
] as const;

/** "YYYY-MM" -> [inicio do mes, inicio do mes seguinte), ambos em UTC meia-noite. */
export function monthRange(month: string): { start: Date; end: Date } {
  const [year, monthNumber] = month.split("-").map(Number);
  const start = new Date(Date.UTC(year, monthNumber - 1, 1));
  const end = new Date(Date.UTC(year, monthNumber, 1));
  return { start, end };
}

export function currentMonthKey(): string {
  const now = new Date();
  return `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, "0")}`;
}

export function shiftMonth(month: string, delta: number): string {
  const [year, monthNumber] = month.split("-").map(Number);
  const date = new Date(Date.UTC(year, monthNumber - 1 + delta, 1));
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}`;
}

/**
 * Monta o relatorio financeiro de um mes (Secao 6 dos requisitos: custo real de producao vs.
 * faturamento, margem bruta/liquida por pedido e por produto, custo de reposicao de estoque,
 * DRE simplificado).
 *
 * "Faturamento" considera pedidos que chegaram a ser aprovados (status atual != QUOTE e !=
 * CANCELLED), no mes em que a aprovacao aconteceu (nao a criacao do orcamento) — a data de
 * aprovacao vem de `order_status_history` (evento QUOTE -> APPROVED), que e quando a baixa de
 * estoque tambem acontece (ver src/lib/orders/apply-status-change.ts). Pedidos cancelados
 * depois de aprovados NAO contam como faturamento, mesmo que tenham passado por APPROVED —
 * o estoque ja foi estornado no cancelamento, entao nao faz sentido contar a receita.
 */
export async function buildMonthlyReport(
  tx: TenantTx,
  companyId: string,
  month: string,
): Promise<MonthlyFinancialReport> {
  const { start, end } = monthRange(month);

  const candidateOrders = await tx.order.findMany({
    where: { status: { in: [...REVENUE_RECOGNIZED_STATUSES] } },
    include: {
      items: { include: { product: { select: { id: true, sku: true, name: true } } } },
      statusEvents: { where: { toStatus: "APPROVED" }, take: 1 },
    },
  });

  const ordersInMonth = candidateOrders.filter((order) => {
    const approvedEvent = order.statusEvents[0];
    if (!approvedEvent) return false;
    return approvedEvent.changedAt >= start && approvedEvent.changedAt < end;
  });

  let revenue = 0;
  let productionCost = 0;
  const byProductMap = new Map<string, ProductFinancialRow>();

  for (const order of ordersInMonth) {
    for (const item of order.items) {
      const itemRevenue = Number(item.subtotal);
      const itemCost = Number(item.unitCost) * item.quantity;
      revenue += itemRevenue;
      productionCost += itemCost;

      const row = byProductMap.get(item.productId) ?? {
        productId: item.productId,
        sku: item.product.sku,
        name: item.product.name,
        quantity: 0,
        revenue: 0,
        cost: 0,
        grossProfit: 0,
        grossMarginPct: 0,
      };
      row.quantity += item.quantity;
      row.revenue += itemRevenue;
      row.cost += itemCost;
      byProductMap.set(item.productId, row);
    }
  }

  const byProduct = Array.from(byProductMap.values())
    .map((row) => {
      const grossProfit = row.revenue - row.cost;
      return {
        ...row,
        grossProfit,
        grossMarginPct: row.revenue > 0 ? (grossProfit / row.revenue) * 100 : 0,
      };
    })
    .sort((a, b) => b.revenue - a.revenue);

  const grossProfit = revenue - productionCost;
  const grossMarginPct = revenue > 0 ? (grossProfit / revenue) * 100 : 0;

  // Custo de reposicao de estoque: insumos efetivamente consumidos em producao no periodo,
  // precificados ao custo unitario ATUAL do insumo (quanto custaria comprar de novo hoje).
  const consumptionMovements = await tx.stockMovement.findMany({
    where: { reason: "PRODUCTION_CONSUMPTION", createdAt: { gte: start, lt: end } },
    include: {
      material: { select: { purchasePrice: true, totalQuantityPurchased: true } },
    },
  });

  let restockCost = 0;
  for (const movement of consumptionMovements) {
    const consumedQty = Math.abs(Number(movement.quantity));
    const totalPurchased = Number(movement.material.totalQuantityPurchased);
    const unitCost = totalPurchased > 0 ? Number(movement.material.purchasePrice) / totalPurchased : 0;
    restockCost += consumedQty * unitCost;
  }

  // Impostos estimados: taxPct atual de cada produto (ou padrao da empresa se o produto nao
  // tiver override), aplicado sobre a receita do produto no periodo. Usa o percentual ATUAL,
  // nao o vigente na hora do pedido — simplificacao razoavel para um DRE "simplificado".
  const company = await tx.company.findUniqueOrThrow({ where: { id: companyId } });
  const productIds = Array.from(byProductMap.keys());
  const productsTax =
    productIds.length > 0
      ? await tx.product.findMany({ where: { id: { in: productIds } }, select: { id: true, taxPct: true } })
      : [];
  const taxPctByProduct = new Map(
    productsTax.map((product) => [
      product.id,
      product.taxPct !== null ? Number(product.taxPct) : Number(company.defaultTaxPct),
    ]),
  );

  let estimatedTaxes = 0;
  for (const row of byProduct) {
    const pct = taxPctByProduct.get(row.productId) ?? Number(company.defaultTaxPct);
    estimatedTaxes += row.revenue * (pct / 100);
  }

  const fixedExpensesRaw = await tx.fixedExpense.findMany({
    where: { month: start },
    orderBy: { createdAt: "asc" },
  });
  const fixedExpenses = fixedExpensesRaw.map((expense) => ({
    id: expense.id,
    description: expense.description,
    amount: Number(expense.amount),
  }));
  const fixedCosts = fixedExpenses.reduce((sum, expense) => sum + expense.amount, 0);

  const netProfit = grossProfit - estimatedTaxes - fixedCosts;
  const netMarginPct = revenue > 0 ? (netProfit / revenue) * 100 : 0;

  return {
    month,
    ordersCount: ordersInMonth.length,
    revenue,
    productionCost,
    grossProfit,
    grossMarginPct,
    estimatedTaxes,
    fixedCosts,
    netProfit,
    netMarginPct,
    restockCost,
    byProduct,
    fixedExpenses,
  };
}
