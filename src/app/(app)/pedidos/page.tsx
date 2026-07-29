import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/current-user";
import { withTenantContext } from "@/lib/db/tenant-client";
import { formatBRL, formatOrderStatus } from "@/lib/format";

export default async function OrdersPage() {
  const current = await getCurrentUser();
  if (!current) redirect("/login");

  const orders = await withTenantContext(current.companyId, (tx) =>
    tx.order.findMany({
      orderBy: { orderNumber: "desc" },
      include: {
        customer: { select: { name: true } },
        items: { select: { subtotal: true } },
      },
    }),
  );

  return (
    <div className="flex flex-1 flex-col gap-4 px-6 py-8">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-semibold text-black dark:text-zinc-50">Pedidos</h1>
        <Link
          href="/pedidos/novo"
          className="flex h-10 items-center justify-center rounded-full bg-foreground px-5 text-sm font-medium text-background transition-colors hover:bg-[#383838] dark:hover:bg-[#ccc]"
        >
          Novo pedido
        </Link>
      </div>

      {orders.length === 0 ? (
        <p className="text-sm text-zinc-600 dark:text-zinc-400">Nenhum pedido ainda.</p>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-black/[.08] dark:border-white/[.145]">
          <table className="w-full min-w-[640px] text-left text-sm">
            <thead className="bg-black/[.03] text-xs uppercase tracking-wide text-zinc-500 dark:bg-white/[.04]">
              <tr>
                <th className="px-4 py-3 font-medium">Numero</th>
                <th className="px-4 py-3 font-medium">Cliente</th>
                <th className="px-4 py-3 font-medium">Status</th>
                <th className="px-4 py-3 font-medium">Itens</th>
                <th className="px-4 py-3 font-medium">Total</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-black/[.06] dark:divide-white/[.08]">
              {orders.map((order) => {
                const total = order.items.reduce((sum, item) => sum + Number(item.subtotal), 0);
                return (
                  <tr key={order.id} className="hover:bg-black/[.02] dark:hover:bg-white/[.03]">
                    <td className="px-4 py-3 font-mono">
                      <Link
                        href={`/pedidos/${order.id}`}
                        className="font-medium text-black hover:underline dark:text-zinc-50"
                      >
                        #{order.orderNumber}
                      </Link>
                    </td>
                    <td className="px-4 py-3 text-zinc-700 dark:text-zinc-300">
                      {order.customer.name}
                    </td>
                    <td className="px-4 py-3 text-zinc-700 dark:text-zinc-300">
                      {formatOrderStatus(order.status)}
                    </td>
                    <td className="px-4 py-3 text-zinc-700 dark:text-zinc-300">
                      {order.items.length}
                    </td>
                    <td className="px-4 py-3 text-zinc-700 dark:text-zinc-300">
                      {formatBRL(total)}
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
