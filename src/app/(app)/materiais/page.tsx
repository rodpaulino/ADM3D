import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/current-user";
import { withTenantContext } from "@/lib/db/tenant-client";
import { formatBRL, formatMaterialKind, formatNumber, formatUnit } from "@/lib/format";

export default async function MaterialsPage() {
  const current = await getCurrentUser();
  if (!current) redirect("/login");

  const materials = await withTenantContext(current.companyId, (tx) =>
    tx.material.findMany({ orderBy: { createdAt: "desc" } }),
  );

  return (
    <div className="flex flex-1 flex-col gap-4 px-6 py-8">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-semibold text-black dark:text-zinc-50">Insumos</h1>
        <Link
          href="/materiais/novo"
          className="flex h-10 items-center justify-center rounded-full bg-foreground px-5 text-sm font-medium text-background transition-colors hover:bg-[#383838] dark:hover:bg-[#ccc]"
        >
          Novo insumo
        </Link>
      </div>

      {materials.length === 0 ? (
        <p className="text-sm text-zinc-600 dark:text-zinc-400">
          Nenhum insumo cadastrado ainda.
        </p>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-black/[.08] dark:border-white/[.145]">
          <table className="w-full min-w-[760px] text-left text-sm">
            <thead className="bg-black/[.03] text-xs uppercase tracking-wide text-zinc-500 dark:bg-white/[.04]">
              <tr>
                <th className="px-4 py-3 font-medium">Tipo</th>
                <th className="px-4 py-3 font-medium">Fabricante</th>
                <th className="px-4 py-3 font-medium">Cor / Especificacao</th>
                <th className="px-4 py-3 font-medium">Estoque atual</th>
                <th className="px-4 py-3 font-medium">Custo unitario</th>
                <th className="px-4 py-3 font-medium">Validade</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-black/[.06] dark:divide-white/[.08]">
              {materials.map((material) => {
                const unitCost =
                  Number(material.totalQuantityPurchased) > 0
                    ? Number(material.purchasePrice) / Number(material.totalQuantityPurchased)
                    : 0;

                return (
                  <tr key={material.id} className="hover:bg-black/[.02] dark:hover:bg-white/[.03]">
                    <td className="px-4 py-3">
                      <Link
                        href={`/materiais/${material.id}`}
                        className="font-medium text-black hover:underline dark:text-zinc-50"
                      >
                        {formatMaterialKind(material.kind)}
                      </Link>
                    </td>
                    <td className="px-4 py-3 text-zinc-700 dark:text-zinc-300">
                      {material.manufacturer}
                    </td>
                    <td className="px-4 py-3 text-zinc-700 dark:text-zinc-300">
                      {material.colorSpec}
                    </td>
                    <td className="px-4 py-3 text-zinc-700 dark:text-zinc-300">
                      {formatNumber(material.currentStock.toString())} {formatUnit(material.unit)}
                    </td>
                    <td className="px-4 py-3 text-zinc-700 dark:text-zinc-300">
                      {formatBRL(unitCost)}/{formatUnit(material.unit)}
                    </td>
                    <td className="px-4 py-3 text-zinc-700 dark:text-zinc-300">
                      {material.expiryDate
                        ? new Date(material.expiryDate).toLocaleDateString("pt-BR")
                        : "—"}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
