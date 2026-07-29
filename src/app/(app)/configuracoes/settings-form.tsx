"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Field, inputClass } from "@/components/form/field";

export interface SettingsFormValues {
  kwhPrice: string;
  makerHourlyRate: string;
  defaultProfitMarginPct: string;
  defaultTaxPct: string;
}

export function SettingsForm({ initialValues }: { initialValues: SettingsFormValues }) {
  const router = useRouter();
  const [values, setValues] = useState<SettingsFormValues>(initialValues);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const [loading, setLoading] = useState(false);

  function update<K extends keyof SettingsFormValues>(key: K, value: SettingsFormValues[K]) {
    setValues((prev) => ({ ...prev, [key]: value }));
    setSuccess(false);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setSuccess(false);
    setLoading(true);

    try {
      const res = await fetch("/api/company", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(values),
      });

      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error ?? "Nao foi possivel salvar");
      }

      setSuccess(true);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Nao foi possivel salvar");
    } finally {
      setLoading(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="flex max-w-md flex-col gap-4">
      <Field label="Valor do kWh na sua regiao (R$)">
        <input
          required
          type="number"
          step="0.0001"
          min="0"
          className={inputClass}
          value={values.kwhPrice}
          onChange={(e) => update("kwhPrice", e.target.value)}
        />
      </Field>

      <Field label="Sua hora de trabalho / mao de obra (R$/h)">
        <input
          required
          type="number"
          step="0.01"
          min="0"
          className={inputClass}
          value={values.makerHourlyRate}
          onChange={(e) => update("makerHourlyRate", e.target.value)}
        />
      </Field>

      <Field label="Margem de lucro padrao (%)">
        <input
          required
          type="number"
          step="0.1"
          min="0"
          className={inputClass}
          value={values.defaultProfitMarginPct}
          onChange={(e) => update("defaultProfitMarginPct", e.target.value)}
        />
      </Field>

      <Field label="Taxas/impostos padrao (%)">
        <input
          required
          type="number"
          step="0.1"
          min="0"
          className={inputClass}
          value={values.defaultTaxPct}
          onChange={(e) => update("defaultTaxPct", e.target.value)}
        />
      </Field>

      <p className="text-xs text-zinc-500">
        Esses valores sao usados como padrao no calculo de preco de todos os produtos. Cada
        produto pode sobrescrever a margem e a taxa individualmente.
      </p>

      {error && <p className="text-sm text-red-600 dark:text-red-400">{error}</p>}
      {success && <p className="text-sm text-emerald-600 dark:text-emerald-400">Salvo.</p>}

      <button
        type="submit"
        disabled={loading}
        className="flex h-11 w-fit items-center justify-center rounded-full bg-foreground px-5 font-medium text-background transition-colors hover:bg-[#383838] disabled:opacity-60 dark:hover:bg-[#ccc]"
      >
        {loading ? "Salvando..." : "Salvar configuracoes"}
      </button>
    </form>
  );
}
