import { notFound, redirect } from "next/navigation";
import Link from "next/link";
import { getCurrentUser } from "@/lib/auth/current-user";
import { withTenantContext } from "@/lib/db/tenant-client";
import { formatBRL, formatOrderStatus } from "@/lib/format";
import { StatusActions } from "./status-actions";
import type { OrderStatusValue } from "@/lib/orders/status-transitions";

interface PageProps {
  params: Promise<{ id: string }>;
}

export default async function OrderDetailPage({ params }: PageProps) {
  const current = await getCurrentUser();
  if (!current) redirect("/login");

  const { id } = await params;

  const order = await withTenantContext(current.companyId, (tx) =>
    tx.order.findUnique({
      where: { id },
      include: {
        customer: true,
        items: { include: { product: { select: { sku: true, name: true } } } },
        statusEvents: { orderBy: { changedAt: "asc" } },
      },
    }),
  );
  if (!order) notFound();

  const total = order.items.reduce((sum, item) => sum + Number(item.subtotal), 0);
  const totalCost = order.items.reduce(
    (sum, item) => sum + Number(item.unitCost) * item.quantity,
    0,
  );

  return (
    <div className="flex flex-1 flex-col gap-8 px-6 py-8 lg:flex-row">
      <div className="max-w-2xl flex-1">
        <div className="mb-4 flex items-center justify-between">
          <div>
            <p className="text-xs text-zinc-500">Pedido</p>
            <h1 className="text-xl font-semibold text-black dark:text-zinc-50">
              #{order.orderNumber} — {order.customer.name}
            </h1>
          </div>
          <Link
            href="/pedidos"
            className="text-sm text-zinc-600 hover:underline dark:text-zinc-400"
          >
            Voltar
          </Link>
        </div>

        <p className="mb-4 text-sm text-zinc-600 dark:text-zinc-400">
          Status atual:{" "}
          <strong className="text-black dark:text-zinc-50">
            {formatOrderStatus(order.status)}
          </strong>
        </p>

        <div className="overflow-x-auto rounded-xl border border-black/[.08] dark:border-white/[.145]">
          <table className="w-full text-left text-sm">
            <thead className="bg-black/[.03] text-xs uppercase tracking-wide text-zinc-500 dark:bg-white/[.04]">
              <tr>
                <th className="px-4 py-3 font-medium">Produto</th>
                <th className="px-4 py-3 font-medium">Qtd</th>
                <th className="px-4 py-3 font-medium">Preco unit.</th>
                <th className="px-4 py-3 font-medium">Custo unit.</th>
                <th className="px-4 py-3 font-medium">Subtotal</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-black/[.06] dark:divide-white/[.08]">
              {order.items.map((item) => (
                <tr key={item.id}>
                  <td className="px-4 py-3 text-zinc-700 dark:text-zinc-300">
                    {item.product.sku} · {item.product.name}
                  </td>
                  <td className="px-4 py-3 text-zinc-700 dark:text-zinc-300">{item.quantity}</td>
                  <td className="px-4 py-3 text-zinc-700 dark:text-zinc-300">
                    {formatBRL(item.unitPrice.toString())}
                  </td>
                  <td className="px-4 py-3 text-zinc-700 dark:text-zinc-300">
                    {formatBRL(item.unitCost.toString())}
                  </td>
                  <td className="px-4 py-3 text-zinc-700 dark:text-zinc-300">
                    {formatBRL(item.subtotal.toString())}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="mt-3 flex justify-end gap-8 text-sm">
          <p className="text-zinc-600 dark:text-zinc-400">Custo total: {formatBRL(totalCost)}</p>
          <p className="text-lg font-semibold text-black dark:text-zinc-50">
            Total: {formatBRL(total)}
          </p>
        </div>

        {order.notes && (
          <p className="mt-4 text-sm text-zinc-600 dark:text-zinc-400">
            <strong className="text-black dark:text-zinc-50">Observacoes:</strong> {order.notes}
          </p>
        )}
      </div>

      <div className="max-w-sm flex-1">
        <h2 className="mb-2 text-sm font-semibold text-black dark:text-zinc-50">Acoes</h2>
        <StatusActions orderId={order.id} status={order.status as OrderStatusValue} />

        <h2 className="mb-2 mt-6 text-sm font-semibold text-black dark:text-zinc-50">
          Historico
        </h2>
        <ul className="flex flex-col gap-2 text-sm">
          {order.statusEvents.map((event) => (
            <li
              key={event.id}
              className="rounded-lg border border-black/[.06] px-3 py-2 dark:border-white/[.08]"
            >
              <p className="text-black dark:text-zinc-50">
                {event.fromStatus ? `${formatOrderStatus(event.fromStatus)} -> ` : ""}
                {formatOrderStatus(event.toStatus)}
              </p>
              <p className="text-xs text-zinc-500">
                {new Date(event.changedAt).toLocaleString("pt-BR")}
              </p>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
