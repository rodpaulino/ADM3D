import type { TenantTx } from "@/lib/db/tenant-client";
import { adjustMaterialStock } from "@/lib/materials/adjust-stock";
import { AppError } from "@/lib/api/app-error";

interface ApprovalItem {
  id: string;
  productId: string;
  quantity: number;
  product: {
    trackFinishedStock: boolean;
    finishedStockQuantity: unknown; // Prisma Decimal
    bomItems: { materialId: string; quantityUsed: unknown }[]; // Prisma Decimal
  };
}

/**
 * Baixa automatica de estoque na aprovacao do pedido (QUOTE -> APPROVED — Secao 5 dos
 * requisitos). Para cada item: se o produto controla estoque de produto acabado e tem
 * quantidade suficiente pronta, debita de la (pronta entrega); senao, debita os insumos do
 * BOM proporcionalmente (sob encomenda). A decisao fica gravada em
 * `order_items.fulfillment_source` para o cancelamento estornar exatamente o que foi debitado.
 */
export async function applyApproval(
  tx: TenantTx,
  companyId: string,
  orderId: string,
  items: ApprovalItem[],
  userId: string | null,
): Promise<void> {
  const materialNeeds = new Map<string, number>();

  const plans = items.map((item) => {
    const finishedAvailable = Number(item.product.finishedStockQuantity);
    const useFinishedStock = item.product.trackFinishedStock && finishedAvailable >= item.quantity;

    if (!useFinishedStock) {
      for (const bomItem of item.product.bomItems) {
        const needed = Number(bomItem.quantityUsed) * item.quantity;
        materialNeeds.set(bomItem.materialId, (materialNeeds.get(bomItem.materialId) ?? 0) + needed);
      }
    }

    return {
      itemId: item.id,
      productId: item.productId,
      quantity: item.quantity,
      source: useFinishedStock ? ("FINISHED_STOCK" as const) : ("MATERIALS" as const),
    };
  });

  // Debita os insumos primeiro — adjustMaterialStock ja e atomico e falha com 422 se faltar
  // estoque, o que aborta a transacao inteira (nada fica parcialmente aplicado).
  for (const [materialId, needed] of materialNeeds) {
    await adjustMaterialStock(tx, materialId, -needed);
    await tx.stockMovement.create({
      data: {
        companyId,
        materialId,
        type: "OUT",
        reason: "PRODUCTION_CONSUMPTION",
        quantity: String(-needed),
        referenceOrderId: orderId,
        createdById: userId ?? undefined,
      },
    });
  }

  for (const plan of plans) {
    if (plan.source === "FINISHED_STOCK") {
      await tx.product.update({
        where: { id: plan.productId },
        data: { finishedStockQuantity: { decrement: plan.quantity } },
      });
    }
    await tx.orderItem.update({
      where: { id: plan.itemId },
      data: { fulfillmentSource: plan.source },
    });
  }
}

interface CancellationItem {
  id: string;
  productId: string;
  quantity: number;
  fulfillmentSource: "FINISHED_STOCK" | "MATERIALS" | null;
}

/**
 * Estorna a baixa feita em `applyApproval` quando um pedido ja aprovado e cancelado. Insumos
 * sao restaurados a partir dos `stock_movements` de PRODUCTION_CONSUMPTION referenciando este
 * pedido (nao recalculados do BOM atual — assim continuam corretos mesmo que o BOM do produto
 * tenha mudado desde a aprovacao). Produto acabado e restaurado por item, usando
 * `fulfillment_source` gravado na aprovacao.
 */
export async function applyCancellationReversal(
  tx: TenantTx,
  companyId: string,
  orderId: string,
  items: CancellationItem[],
  userId: string | null,
): Promise<void> {
  const consumptionMovements = await tx.stockMovement.findMany({
    where: { referenceOrderId: orderId, reason: "PRODUCTION_CONSUMPTION" },
  });

  for (const movement of consumptionMovements) {
    const restoreQty = -Number(movement.quantity); // original era negativo (OUT)
    if (restoreQty <= 0) continue;

    await adjustMaterialStock(tx, movement.materialId, restoreQty);
    await tx.stockMovement.create({
      data: {
        companyId,
        materialId: movement.materialId,
        type: "IN",
        reason: "ORDER_CANCEL_RETURN",
        quantity: String(restoreQty),
        referenceOrderId: orderId,
        createdById: userId ?? undefined,
      },
    });
  }

  for (const item of items) {
    if (item.fulfillmentSource !== "FINISHED_STOCK") continue;

    const result = await tx.product.updateMany({
      where: { id: item.productId },
      data: { finishedStockQuantity: { increment: item.quantity } },
    });
    if (result.count === 0) {
      throw new AppError("Produto do pedido nao encontrado ao estornar estoque", 500);
    }
  }
}
