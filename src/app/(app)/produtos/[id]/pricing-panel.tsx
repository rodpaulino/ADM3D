"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Field, inputClass } from "@/components/form/field";
import { calculateProductCost } from "@/lib/pricing/calculate";
import { formatBRL } from "@/lib/format";

interface PrinterOption {
  id: string;
  name: string;
  powerKw: string;
  maintenanceCostPerHour: string;
}

interface CompanySettings {
  kwhPrice: string;
  makerHourlyRate: string;
  defaultProfitMarginPct: string;
  defaultTaxPct: string;
}

interface BomItemForPricing {
  quantityUsed: string;
  material: { purchasePrice: string; totalQuantityPurchased: string };
}

interface PricingPanelProps {
  productId: string;
  printTimeMinutes: number;
  postProcessingTimeMinutes: number;
  printers: PrinterOption[];
  company: CompanySettings;
  bomItems: BomItemForPricing[];
  initialDefaultPrinterId: string | null;
  initialProfitMarginPct: string | null;
  initialTaxPct: string | null;
  initialListPrice: string | null;
}

export function PricingPanel({
  productId,
  printTimeMinutes,
  postProcessingTimeMinutes,
  printers,
  company,
  bomItems,
  initialDefaultPrinterId,
  initialProfitMarginPct,
  initialTaxPct,
  initialListPrice,
}: PricingPanelProps) {
  const router = useRouter();
  const [printerId, setPrinterId] = useState(initialDefaultPrinterId ?? "");
  const [marginInput, setMarginInput] = useState(initialProfitMarginPct ?? "");
  const [taxInput, setTaxInput] = useState(initialTaxPct ?? "");
  const [listPriceInput, setListPriceInput] = useState(initialListPrice ?? "");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const breakdown = useMemo(() => {
    const printer = printers.find((p) => p.id === printerId) ?? null;

    return calculateProductCost({
      bomItems: bomItems.map((item) => ({
        quantityUsed: Number(item.quantityUsed),
        material: {
          purchasePrice: Number(item.material.purchasePrice),
          totalQuantityPurchased: Number(item.material.totalQuantityPurchased),
        },
      })),
      printTimeMinutes,
      postProcessingTimeMinutes,
      printer: printer
        ? { powerKw: Number(printer.powerKw), maintenanceCostPerHour: Number(printer.maintenanceCostPerHour) }
        : null,
      company: {
        kwhPrice: Number(company.kwhPrice),
        makerHourlyRate: Number(company.makerHourlyRate),
        defaultProfitMarginPct: Number(company.defaultProfitMarginPct),
        defaultTaxPct: Number(company.defaultTaxPct),
      },
      profitMarginPct: marginInput === "" ? null : Number(marginInput),
      taxPct: taxInput === "" ? null : Number(taxInput),
    });
  }, [printerId, marginInput, taxInput, printers, bomItems, printTimeMinutes, postProcessingTimeMinutes, company]);

  const listPrice = listPriceInput === "" ? null : Number(listPriceInput);
  const belowSuggested = listPrice !== null && listPrice < breakdown.suggestedMinPrice;

  async function handleSave() {
    setError(null);
    setLoading(true);
    try {
      const res = await fetch(`/api/products/${productId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          defaultPrinterId: printerId === "" ? null : printerId,
          profitMarginPct: marginInput === "" ? null : Number(marginInput),
          taxPct: taxInput === "" ? null : Number(taxInput),
          listPrice: listPriceInput === "" ? null : Number(listPriceInput),
        }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error ?? "Nao foi possivel salvar a precificacao");
      }
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Nao foi possivel salvar a precificacao");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <Field label="Impressora usada">
        <select className={inputClass} value={printerId} onChange={(e) => setPrinterId(e.target.value)}>
          <option value="">Nenhuma selecionada</option>
          {printers.map((printer) => (
            <option key={printer.id} value={printer.id}>
              {printer.name}
            </option>
          ))}
        </select>
      </Field>
      {printerId === "" && (
        <p className="-mt-2 text-xs text-amber-600 dark:text-amber-400">
          Sem impressora selecionada, custo de energia e depreciacao ficam zerados.
        </p>
      )}

      <div className="rounded-xl border border-black/[.08] p-4 text-sm dark:border-white/[.145]">
        <BreakdownRow label="Custo de insumos" value={breakdown.materialsCost} />
        <BreakdownRow label="Custo de energia" value={breakdown.energyCost} />
        <BreakdownRow label="Depreciacao/manutencao" value={breakdown.depreciationCost} />
        <BreakdownRow label="Mao de obra" value={breakdown.laborCost} />
        <div className="mt-2 flex items-center justify-between border-t border-black/[.08] pt-2 font-medium text-black dark:border-white/[.145] dark:text-zinc-50">
          <span>Custo total de producao</span>
          <span>{formatBRL(breakdown.totalProductionCost)}</span>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <Field label={`Margem de lucro % (padrao: ${company.defaultProfitMarginPct}%)`}>
          <input
            type="number"
            step="0.1"
            min="0"
            placeholder={company.defaultProfitMarginPct}
            className={inputClass}
            value={marginInput}
            onChange={(e) => setMarginInput(e.target.value)}
          />
        </Field>
        <Field label={`Taxas/impostos % (padrao: ${company.defaultTaxPct}%)`}>
          <input
            type="number"
            step="0.1"
            min="0"
            placeholder={company.defaultTaxPct}
            className={inputClass}
            value={taxInput}
            onChange={(e) => setTaxInput(e.target.value)}
          />
        </Field>
      </div>

      <div className="rounded-xl border border-black/[.08] p-4 dark:border-white/[.145]">
        <p className="text-xs uppercase tracking-wide text-zinc-500">Preco minimo sugerido</p>
        <p className="text-2xl font-semibold text-black dark:text-zinc-50">
          {formatBRL(breakdown.suggestedMinPrice)}
        </p>
      </div>

      <Field label="Preco de tabela (final)">
        <input
          type="number"
          step="0.01"
          min="0"
          className={inputClass}
          value={listPriceInput}
          onChange={(e) => setListPriceInput(e.target.value)}
        />
      </Field>
      {belowSuggested && (
        <p className="-mt-2 text-xs text-red-600 dark:text-red-400">
          Preco de tabela abaixo do minimo sugerido.
        </p>
      )}

      {error && <p className="text-sm text-red-600 dark:text-red-400">{error}</p>}

      <button
        type="button"
        onClick={handleSave}
        disabled={loading}
        className="flex h-10 w-fit items-center justify-center rounded-full bg-foreground px-4 text-sm font-medium text-background transition-colors hover:bg-[#383838] disabled:opacity-60 dark:hover:bg-[#ccc]"
      >
        {loading ? "Salvando..." : "Salvar precificacao"}
      </button>
    </div>
  );
}

function BreakdownRow({ label, value }: { label: string; value: number }) {
  return (
    <div className="flex items-center justify-between py-0.5 text-zinc-700 dark:text-zinc-300">
      <span>{label}</span>
      <span>{formatBRL(value)}</span>
    </div>
  );
}
