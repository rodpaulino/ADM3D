import type { TenantTx } from "@/lib/db/tenant-client";
import { AppError } from "@/lib/api/app-error";

/**
 * Constraints de FK do Postgres NAO passam pela RLS (a checagem de integridade referencial
 * roda internamente como dono da tabela, ignorando as policies). Isso significa que inserir
 * uma linha que APENAS referencia outra tabela tenant-scoped por id (ex: bom_items.material_id,
 * order_items.product_id) nao e bloqueado automaticamente se esse id pertencer a outro tenant
 * — o FK so verifica que a linha existe em algum lugar, nao que o dono bate.
 *
 * Por isso, todo lugar que grava uma referencia desse tipo precisa confirmar explicitamente,
 * via SELECT (que ai sim respeita a RLS), que os ids pertencem ao tenant atual antes de usar.
 */
export async function assertMaterialsBelongToTenant(
  tx: TenantTx,
  materialIds: string[],
): Promise<void> {
  const uniqueIds = Array.from(new Set(materialIds));
  if (uniqueIds.length === 0) return;

  const found = await tx.material.count({ where: { id: { in: uniqueIds } } });
  if (found !== uniqueIds.length) {
    throw new AppError("Um ou mais insumos selecionados sao invalidos", 400);
  }
}

/** Mesma logica de `assertMaterialsBelongToTenant`, para products.default_printer_id. */
export async function assertPrinterBelongsToTenant(
  tx: TenantTx,
  printerId: string | null | undefined,
): Promise<void> {
  if (!printerId) return;

  const found = await tx.printer.findUnique({ where: { id: printerId } });
  if (!found) {
    throw new AppError("Impressora selecionada e invalida", 400);
  }
}

/** Mesma logica, para orders.customer_id. */
export async function assertCustomerBelongsToTenant(tx: TenantTx, customerId: string): Promise<void> {
  const found = await tx.customer.findUnique({ where: { id: customerId } });
  if (!found) {
    throw new AppError("Cliente invalido", 400);
  }
}

/** Mesma logica, para order_items.product_id — retorna os produtos encontrados (com BOM e
 * material, ja que quem chama precisa disso logo em seguida para calcular custo/estoque). */
export async function assertProductsBelongToTenant(tx: TenantTx, productIds: string[]) {
  const uniqueIds = Array.from(new Set(productIds));

  const products = await tx.product.findMany({
    where: { id: { in: uniqueIds } },
    include: {
      bomItems: {
        include: {
          material: {
            select: {
              id: true,
              manufacturer: true,
              colorSpec: true,
              purchasePrice: true,
              totalQuantityPurchased: true,
              currentStock: true,
            },
          },
        },
      },
      defaultPrinter: {
        select: { powerKw: true, maintenanceCostPerHour: true },
      },
    },
  });

  if (products.length !== uniqueIds.length) {
    throw new AppError("Um ou mais produtos selecionados sao invalidos", 400);
  }

  return products;
}
