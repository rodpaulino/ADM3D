import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/current-user";
import { withTenantContext } from "@/lib/db/tenant-client";
import { buildMonthlyReport, currentMonthKey, monthRange, shiftMonth } from "@/lib/finance/report";
import { formatBRL, formatNumber } from "@/lib/format";
import { StatTile } from "@/components/finance/stat-tile";
import { FixedExpensesPanel } from "./fixed-expenses-panel";

interface PageProps {
  searchParams: Promise<{ month?: string }>;
}

export default async function FinancePage({ searchParams }: PageProps) {
  const current = await getCurrentUser();
  if (!current) redirect("/login");

  const { month: monthParam } = await searchParams;
  const month = monthParam && /^\d{4}-\d{2}$/.test(monthParam) ? monthParam : currentMonthKey();

  const report = await withTenantContext(current.companyId, (tx) =>
    buildMonthlyReport(tx, current.companyId, month),
  );

  const rawMonthLabel = new Intl.DateTimeFormat("pt-BR", {
    month: "long",
    year: "numeric",
  }).format(monthRange(month).start);
  // So a primeira letra maiuscula ("Junho de 2026") -- a classe CSS `capitalize` deixaria
  // cada palavra maiuscula, incluindo o "de" ("Junho De 2026").
  const monthLabel = rawMonthLabel.charAt(0).toUpperCase() + rawMonthLabel.slice(1);

  return (
    <div className="flex flex-1 flex-col gap-8 px-6 py-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-xl font-semibold text-black dark:text-zinc-50">
          Financeiro — {monthLabel}
        </h1>
        <div className="flex gap-3 text-sm font-medium text-black dark:text-zinc-50">
          <Link href={`/financeiro?month=${shiftMonth(month, -1)}`} className="hover:underline">
            ← Mes anterior
          </Link>
          <Link href={`/financeiro?month=${currentMonthKey()}`} className="hover:underline">
            Mes atual
          </Link>
          <Link href={`/financeiro?month=${shiftMonth(month, 1)}`} className="hover:underline">
            Proximo mes →
          </Link>
        </div>
      </div>

      <p className="-mt-6 text-xs text-zinc-500">
        {report.ordersCount} pedido(s) aprovado(s) neste mes contam para o faturamento.
      </p>

      <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
        <StatTile label="Faturamento" value={formatBRL(report.revenue)} />
        <StatTile label="Custo de producao" value={formatBRL(report.productionCost)} />
        <StatTile
          label="Lucro bruto"
          value={formatBRL(report.grossProfit)}
          tone={report.grossProfit >= 0 ? "positive" : "negative"}
          hint={`${formatNumber(report.grossMarginPct, 1)}% de margem`}
        />
        <StatTile
          label="Lucro liquido"
          value={formatBRL(report.netProfit)}
          tone={report.netProfit >= 0 ? "positive" : "negative"}
          hint={`${formatNumber(report.netMarginPct, 1)}% de margem`}
        />
        <StatTile
          label="Custo de reposicao de estoque"
          value={formatBRL(report.restockCost)}
          hint="Insumos consumidos em producao no mes, ao custo unitario atual"
        />
        <StatTile label="Impostos estimados" value={formatBRL(report.estimatedTaxes)} />
        <StatTile label="Custos fixos" value={formatBRL(report.fixedCosts)} />
      </div>

      <div className="grid gap-8 lg:grid-cols-2">
        <div>
          <h2 className="mb-2 text-sm font-semibold text-black dark:text-zinc-50">
            DRE simplificado
          </h2>
          <div className="overflow-x-auto rounded-xl border border-black/[.08] dark:border-white/[.145]">
            <table className="w-full text-left text-sm">
              <tbody className="divide-y divide-black/[.06] dark:divide-white/[.08]">
                <DreRow label="Receita" value={report.revenue} />
                <DreRow label="(-) Custos variaveis (producao)" value={-report.productionCost} />
                <DreRow label="= Lucro bruto" value={report.grossProfit} strong />
                <DreRow label="(-) Impostos estimados" value={-report.estimatedTaxes} />
                <DreRow label="(-) Custos fixos" value={-report.fixedCosts} />
                <DreRow label="= Lucro liquido" value={report.netProfit} strong />
              </tbody>
            </table>
          </div>

          <h2 className="mb-2 mt-6 text-sm font-semibold text-black dark:text-zinc-50">
            Custos fixos do mes
          </h2>
          <FixedExpensesPanel month={month} expenses={report.fixedExpenses} />
        </div>

        <div>
          <h2 className="mb-2 text-sm font-semibold text-black dark:text-zinc-50">
            Margem por produto
          </h2>
          {report.byProduct.length === 0 ? (
            <p className="text-sm text-zinc-500">Nenhuma venda aprovada neste mes.</p>
          ) : (
            <div className="overflow-x-auto rounded-xl border border-black/[.08] dark:border-white/[.145]">
              <table className="w-full min-w-[480px] text-left text-sm">
                <thead className="bg-black/[.03] text-xs uppercase tracking-wide text-zinc-500 dark:bg-white/[.04]">
                  <tr>
                    <th className="px-4 py-3 font-medium">Produto</th>
                    <th className="px-4 py-3 font-medium">Qtd</th>
                    <th className="px-4 py-3 font-medium">Receita</th>
                    <th className="px-4 py-3 font-medium">Margem bruta</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-black/[.06] dark:divide-white/[.08]">
                  {report.byProduct.map((row) => (
                    <tr key={row.productId}>
                      <td className="px-4 py-3 text-zinc-700 dark:text-zinc-300">
                        {row.sku} · {row.name}
                      </td>
                      <td className="px-4 py-3 text-zinc-700 dark:text-zinc-300">
                        {row.quantity}
                      </td>
                      <td className="px-4 py-3 text-zinc-700 dark:text-zinc-300">
                        {formatBRL(row.revenue)}
                      </td>
                      <td
                        className={
                          row.grossProfit >= 0
                            ? "px-4 py-3 text-emerald-600 dark:text-emerald-400"
                            : "px-4 py-3 text-red-600 dark:text-red-400"
                        }
                      >
                        {formatBRL(row.grossProfit)} ({formatNumber(row.grossMarginPct, 1)}%)
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function DreRow({
  label,
  value,
  strong = false,
}: {
  label: string;
  value: number;
  strong?: boolean;
}) {
  return (
    <tr
      className={
        strong
          ? "font-semibold text-black dark:text-zinc-50"
          : "text-zinc-700 dark:text-zinc-300"
      }
    >
      <td className="px-4 py-2">{label}</td>
      <td className="px-4 py-2 text-right">{formatBRL(value)}</td>
    </tr>
  );
}
