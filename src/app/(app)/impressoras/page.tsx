import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/current-user";
import { withTenantContext } from "@/lib/db/tenant-client";
import { formatBRL, formatNumber } from "@/lib/format";

export default async function PrintersPage() {
  const current = await getCurrentUser();
  if (!current) redirect("/login");

  const printers = await withTenantContext(current.companyId, (tx) =>
    tx.printer.findMany({ orderBy: { createdAt: "desc" } }),
  );

  return (
    <div className="flex flex-1 flex-col gap-4 px-6 py-8">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-semibold text-black dark:text-zinc-50">Impressoras</h1>
        <Link
          href="/impressoras/novo"
          className="flex h-10 items-center justify-center rounded-full bg-foreground px-5 text-sm font-medium text-background transition-colors hover:bg-[#383838] dark:hover:bg-[#ccc]"
        >
          Nova impressora
        </Link>
      </div>

      {printers.length === 0 ? (
        <p className="text-sm text-zinc-600 dark:text-zinc-400">
          Nenhuma impressora cadastrada ainda. Cadastre para calcular custo de energia e
          depreciacao na precificacao dos produtos.
        </p>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-black/[.08] dark:border-white/[.145]">
          <table className="w-full min-w-[640px] text-left text-sm">
            <thead className="bg-black/[.03] text-xs uppercase tracking-wide text-zinc-500 dark:bg-white/[.04]">
              <tr>
                <th className="px-4 py-3 font-medium">Nome</th>
                <th className="px-4 py-3 font-medium">Tipo</th>
                <th className="px-4 py-3 font-medium">Potencia</th>
                <th className="px-4 py-3 font-medium">Custo/hora</th>
                <th className="px-4 py-3 font-medium">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-black/[.06] dark:divide-white/[.08]">
              {printers.map((printer) => (
                <tr key={printer.id} className="hover:bg-black/[.02] dark:hover:bg-white/[.03]">
                  <td className="px-4 py-3">
                    <Link
                      href={`/impressoras/${printer.id}`}
                      className="font-medium text-black hover:underline dark:text-zinc-50"
                    >
                      {printer.name}
                    </Link>
                  </td>
                  <td className="px-4 py-3 text-zinc-700 dark:text-zinc-300">
                    {printer.type === "FDM" ? "FDM" : "Resina"}
                  </td>
                  <td className="px-4 py-3 text-zinc-700 dark:text-zinc-300">
                    {formatNumber(printer.powerKw.toString())} kW
                  </td>
                  <td className="px-4 py-3 text-zinc-700 dark:text-zinc-300">
                    {formatBRL(printer.maintenanceCostPerHour.toString())}/h
                  </td>
                  <td className="px-4 py-3 text-zinc-700 dark:text-zinc-300">
                    {printer.isActive ? "Ativa" : "Inativa"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
