import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/current-user";
import { withTenantContext } from "@/lib/db/tenant-client";

export default async function CustomersPage() {
  const current = await getCurrentUser();
  if (!current) redirect("/login");

  const customers = await withTenantContext(current.companyId, (tx) =>
    tx.customer.findMany({ orderBy: { name: "asc" } }),
  );

  return (
    <div className="flex flex-1 flex-col gap-4 px-6 py-8">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-semibold text-black dark:text-zinc-50">Clientes</h1>
        <Link
          href="/clientes/novo"
          className="flex h-10 items-center justify-center rounded-full bg-foreground px-5 text-sm font-medium text-background transition-colors hover:bg-[#383838] dark:hover:bg-[#ccc]"
        >
          Novo cliente
        </Link>
      </div>

      {customers.length === 0 ? (
        <p className="text-sm text-zinc-600 dark:text-zinc-400">Nenhum cliente ainda.</p>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-black/[.08] dark:border-white/[.145]">
          <table className="w-full min-w-[560px] text-left text-sm">
            <thead className="bg-black/[.03] text-xs uppercase tracking-wide text-zinc-500 dark:bg-white/[.04]">
              <tr>
                <th className="px-4 py-3 font-medium">Nome</th>
                <th className="px-4 py-3 font-medium">E-mail</th>
                <th className="px-4 py-3 font-medium">Telefone</th>
                <th className="px-4 py-3 font-medium">Cidade</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-black/[.06] dark:divide-white/[.08]">
              {customers.map((customer) => (
                <tr key={customer.id} className="hover:bg-black/[.02] dark:hover:bg-white/[.03]">
                  <td className="px-4 py-3">
                    <Link
                      href={`/clientes/${customer.id}`}
                      className="font-medium text-black hover:underline dark:text-zinc-50"
                    >
                      {customer.name}
                    </Link>
                  </td>
                  <td className="px-4 py-3 text-zinc-700 dark:text-zinc-300">
                    {customer.email ?? "—"}
                  </td>
                  <td className="px-4 py-3 text-zinc-700 dark:text-zinc-300">
                    {customer.phone ?? "—"}
                  </td>
                  <td className="px-4 py-3 text-zinc-700 dark:text-zinc-300">
                    {customer.addressCity ?? "—"}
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
