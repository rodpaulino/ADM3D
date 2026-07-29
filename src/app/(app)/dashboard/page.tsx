import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/current-user";
import { withTenantContext } from "@/lib/db/tenant-client";

export default async function DashboardPage() {
  const current = await getCurrentUser();
  if (!current) redirect("/login");

  const user = await withTenantContext(current.companyId, (tx) =>
    tx.user.findUnique({ where: { id: current.sub } }),
  );
  if (!user) redirect("/login");

  return (
    <div className="flex flex-1 flex-col gap-2 px-6 py-8">
      <p className="text-black dark:text-zinc-50">
        Bem-vindo, <strong>{user.name}</strong>.
      </p>
      <p className="text-sm text-zinc-600 dark:text-zinc-400">
        {user.email} · {user.role === "ADMIN" ? "Administrador" : "Operador"}
      </p>
      <p className="mt-6 text-sm text-zinc-500 dark:text-zinc-500">
        Use o menu acima para gerenciar insumos, produtos, precificacao, pedidos e o
        financeiro da sua empresa.
      </p>
    </div>
  );
}
