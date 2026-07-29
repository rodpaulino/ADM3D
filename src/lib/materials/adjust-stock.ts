import type { TenantTx } from "@/lib/db/tenant-client";
import { AppError } from "@/lib/api/app-error";

/**
 * Ajusta `materials.current_stock` atomicamente: `UPDATE ... SET current_stock =
 * current_stock + delta WHERE id = $1 AND current_stock + delta >= 0`.
 *
 * Por que nao ler o estoque, calcular em JS e escrever de volta (como uma primeira versao
 * fazia): dentro de uma transacao Postgres em READ COMMITTED, duas transacoes concorrentes
 * mexendo no mesmo insumo podem ler o mesmo valor inicial antes de qualquer uma commitar,
 * cada uma calcula com base nesse valor obsoleto e a segunda a commitar sobrescreve a
 * primeira (lost update) — ou pior, deixa o estoque negativo mesmo com a checagem em JS.
 * `increment`/`decrement` do Prisma viram uma unica instrucao SQL atomica no banco, e o WHERE
 * com a checagem de saldo faz a validacao "tem estoque suficiente?" fazer parte da mesma
 * instrucao atomica — sem essa corrida.
 */
export async function adjustMaterialStock(
  tx: TenantTx,
  materialId: string,
  delta: number,
): Promise<void> {
  if (delta === 0) return;

  if (delta < 0) {
    const result = await tx.material.updateMany({
      where: { id: materialId, currentStock: { gte: String(-delta) } },
      data: { currentStock: { increment: delta } },
    });
    if (result.count === 0) {
      const material = await tx.material.findUnique({ where: { id: materialId } });
      if (!material) throw new AppError("Insumo nao encontrado", 404);
      throw new AppError(
        `Estoque insuficiente de ${material.manufacturer} ${material.colorSpec}`,
        422,
      );
    }
    return;
  }

  const result = await tx.material.updateMany({
    where: { id: materialId },
    data: { currentStock: { increment: delta } },
  });
  if (result.count === 0) {
    throw new AppError("Insumo nao encontrado", 404);
  }
}
