import { notFound, redirect } from "next/navigation";
import Link from "next/link";
import { getCurrentUser } from "@/lib/auth/current-user";
import { withTenantContext } from "@/lib/db/tenant-client";
import { MaterialEditForm } from "./material-edit-form";
import { StockPanel } from "./stock-panel";

interface PageProps {
  params: Promise<{ id: string }>;
}

export default async function MaterialDetailPage({ params }: PageProps) {
  const current = await getCurrentUser();
  if (!current) redirect("/login");

  const { id } = await params;

  const { material, movements } = await withTenantContext(current.companyId, async (tx) => {
    const material = await tx.material.findUnique({ where: { id } });
    if (!material) return { material: null, movements: [] };

    const movements = await tx.stockMovement.findMany({
      where: { materialId: id },
      orderBy: { createdAt: "desc" },
      take: 20,
    });

    return { material, movements };
  });

  if (!material) notFound();

  const materialPlain = {
    id: material.id,
    kind: material.kind,
    manufacturer: material.manufacturer,
    colorSpec: material.colorSpec,
    unit: material.unit,
    totalQuantityPurchased: material.totalQuantityPurchased.toString(),
    currentStock: material.currentStock.toString(),
    purchasePrice: material.purchasePrice.toString(),
    manufactureDate: material.manufactureDate
      ? material.manufactureDate.toISOString().slice(0, 10)
      : "",
    expiryDate: material.expiryDate ? material.expiryDate.toISOString().slice(0, 10) : "",
  };

  const movementsPlain = movements.map((movement) => ({
    id: movement.id,
    type: movement.type,
    reason: movement.reason,
    quantity: movement.quantity.toString(),
    createdAt: movement.createdAt.toISOString(),
  }));

  return (
    <div className="flex flex-1 flex-col gap-8 px-6 py-8 lg:flex-row">
      <div className="max-w-xl flex-1">
        <div className="mb-4 flex items-center justify-between">
          <h1 className="text-xl font-semibold text-black dark:text-zinc-50">Editar insumo</h1>
          <Link
            href="/materiais"
            className="text-sm text-zinc-600 hover:underline dark:text-zinc-400"
          >
            Voltar
          </Link>
        </div>
        <MaterialEditForm material={materialPlain} />
      </div>

      <div className="max-w-md flex-1">
        <StockPanel
          materialId={material.id}
          currentStock={materialPlain.currentStock}
          unit={material.unit}
          movements={movementsPlain}
        />
      </div>
    </div>
  );
}
