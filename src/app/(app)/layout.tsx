import type { ReactNode } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/current-user";
import { withTenantContext } from "@/lib/db/tenant-client";
import { LogoutButton } from "@/components/auth/logout-button";

const NAV_ITEMS = [
  { href: "/dashboard", label: "Dashboard" },
  { href: "/materiais", label: "Insumos" },
  { href: "/categorias", label: "Categorias" },
  { href: "/produtos", label: "Produtos" },
  { href: "/impressoras", label: "Impressoras" },
  { href: "/clientes", label: "Clientes" },
  { href: "/pedidos", label: "Pedidos" },
  { href: "/financeiro", label: "Financeiro" },
  { href: "/configuracoes", label: "Configuracoes" },
];

export default async function AppLayout({ children }: { children: ReactNode }) {
  const current = await getCurrentUser();
  if (!current) redirect("/login");

  const company = await withTenantContext(current.companyId, (tx) =>
    tx.company.findUnique({
      where: { id: current.companyId },
      select: { tradeName: true },
    }),
  );
  if (!company) redirect("/login");

  return (
    <div className="flex min-h-full flex-1 flex-col bg-zinc-50 dark:bg-black">
      <header className="flex items-center justify-between border-b border-black/[.08] px-6 py-4 dark:border-white/[.145]">
        <div className="flex items-center gap-6">
          <p className="text-sm font-semibold text-black dark:text-zinc-50">
            {company.tradeName}
          </p>
          <nav className="flex gap-4 text-sm text-zinc-600 dark:text-zinc-400">
            {NAV_ITEMS.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className="hover:text-black dark:hover:text-zinc-50"
              >
                {item.label}
              </Link>
            ))}
          </nav>
        </div>
        <LogoutButton />
      </header>

      <main className="flex flex-1 flex-col">{children}</main>
    </div>
  );
}
