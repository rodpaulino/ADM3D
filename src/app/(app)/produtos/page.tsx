import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/current-user";
import { withTenantContext } from "@/lib/db/tenant-client";

export default async function ProductsPage() {
  const current = await getCurrentUser();
  if (!current) redirect("/login");

  const products = await withTenantContext(current.companyId, (tx) =>
    tx.product.findMany({
      orderBy: { createdAt: "desc" },
      include: {
        category: { select: { name: true } },
        _count: { select: { bomItems: true, photos: true } },
      },
    }),
  );

  return (
    <div className="flex flex-1 flex-col gap-4 px-6 py-8">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-semibold text-black dark:text-zinc-50">Produtos</h1>
        <Link
          href="/produtos/novo"
          className="flex h-10 items-center justify-center rounded-full bg-foreground px-5 text-sm font-medium text-background transition-colors hover:bg-[#383838] dark:hover:bg-[#ccc]"
        >
          Novo produto
        </Link>
      </div>

      {products.length === 0 ? (
        <p className="text-sm text-zinc-600 dark:text-zinc-400">
          Nenhum produto cadastrado ainda.
        </p>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-black/[.08] dark:border-white/[.145]">
          <table className="w-full min-w-[720px] text-left text-sm">
            <thead className="bg-black/[.03] text-xs uppercase tracking-wide text-zinc-500 dark:bg-white/[.04]">
              <tr>
                <th className="px-4 py-3 font-medium">SKU</th>
                <th className="px-4 py-3 font-medium">Nome</th>
                <th className="px-4 py-3 font-medium">Categoria</th>
                <th className="px-4 py-3 font-medium">Tempo impressao</th>
                <th className="px-4 py-3 font-medium">Insumos no BOM</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-black/[.06] dark:divide-white/[.08]">
              {products.map((product) => (
                <tr key={product.id} className="hover:bg-black/[.02] dark:hover:bg-white/[.03]">
                  <td className="px-4 py-3 font-mono text-zinc-700 dark:text-zinc-300">
                    <Link
                      href={`/produtos/${product.id}`}
                      className="font-medium text-black hover:underline dark:text-zinc-50"
                    >
                      {product.sku}
                    </Link>
                  </td>
                  <td className="px-4 py-3 text-zinc-700 dark:text-zinc-300">{product.name}</td>
                  <td className="px-4 py-3 text-zinc-700 dark:text-zinc-300">
                    {product.category.name}
                  </td>
                  <td className="px-4 py-3 text-zinc-700 dark:text-zinc-300">
                    {product.printTimeMinutes} min
                  </td>
                  <td className="px-4 py-3 text-zinc-700 dark:text-zinc-300">
                    {product._count.bomItems}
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
