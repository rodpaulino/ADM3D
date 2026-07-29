"use client";

import { useState, type FormEvent } from "react";
import { Field, inputClass } from "@/components/form/field";

export interface PrinterFormValues {
  name: string;
  type: "FDM" | "RESIN";
  powerKw: string;
  acquisitionCost: string;
  estimatedLifetimeHours: string;
  maintenanceCostPerHour: string;
  isActive: boolean;
}

const emptyValues: PrinterFormValues = {
  name: "",
  type: "FDM",
  powerKw: "",
  acquisitionCost: "",
  estimatedLifetimeHours: "",
  maintenanceCostPerHour: "",
  isActive: true,
};

interface PrinterFormProps {
  initialValues?: Partial<PrinterFormValues>;
  submitLabel: string;
  onSubmit: (values: PrinterFormValues) => Promise<void>;
}

export function PrinterForm({ initialValues, submitLabel, onSubmit }: PrinterFormProps) {
  const [values, setValues] = useState<PrinterFormValues>({ ...emptyValues, ...initialValues });
  const [maintenanceTouched, setMaintenanceTouched] = useState(Boolean(initialValues?.maintenanceCostPerHour));
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  function update<K extends keyof PrinterFormValues>(key: K, value: PrinterFormValues[K]) {
    setValues((prev) => ({ ...prev, [key]: value }));
  }

  function updateAcquisitionInputs(patch: { acquisitionCost?: string; estimatedLifetimeHours?: string }) {
    setValues((prev) => {
      const next = { ...prev, ...patch };
      // Sugere o custo/hora de depreciacao (custo de aquisicao / vida util) enquanto o
      // usuario nao tiver digitado um valor manualmente no campo de custo/hora.
      if (!maintenanceTouched) {
        const cost = Number(next.acquisitionCost);
        const hours = Number(next.estimatedLifetimeHours);
        if (cost > 0 && hours > 0) {
          next.maintenanceCostPerHour = (cost / hours).toFixed(4);
        }
      }
      return next;
    });
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setLoading(true);
    try {
      await onSubmit(values);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Nao foi possivel salvar");
    } finally {
      setLoading(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-4">
      <div className="grid grid-cols-2 gap-3">
        <Field label="Nome">
          <input
            required
            className={inputClass}
            value={values.name}
            onChange={(e) => update("name", e.target.value)}
            placeholder="Ex: Ender-3 V2 #1"
          />
        </Field>
        <Field label="Tipo">
          <select
            className={inputClass}
            value={values.type}
            onChange={(e) => update("type", e.target.value as PrinterFormValues["type"])}
          >
            <option value="FDM">FDM</option>
            <option value="RESIN">Resina</option>
          </select>
        </Field>
      </div>

      <Field label="Potencia media (kW)">
        <input
          required
          type="number"
          step="0.001"
          min="0.001"
          className={inputClass}
          value={values.powerKw}
          onChange={(e) => update("powerKw", e.target.value)}
          placeholder="Ex: 0.35"
        />
      </Field>

      <div className="grid grid-cols-2 gap-3">
        <Field label="Valor de aquisicao (R$, opcional)">
          <input
            type="number"
            step="0.01"
            min="0"
            className={inputClass}
            value={values.acquisitionCost}
            onChange={(e) => updateAcquisitionInputs({ acquisitionCost: e.target.value })}
          />
        </Field>
        <Field label="Vida util estimada (horas, opcional)">
          <input
            type="number"
            step="1"
            min="1"
            className={inputClass}
            value={values.estimatedLifetimeHours}
            onChange={(e) => updateAcquisitionInputs({ estimatedLifetimeHours: e.target.value })}
          />
        </Field>
      </div>

      <Field label="Custo de depreciacao/manutencao por hora (R$)">
        <input
          type="number"
          step="0.0001"
          min="0"
          className={inputClass}
          value={values.maintenanceCostPerHour}
          onChange={(e) => {
            setMaintenanceTouched(true);
            update("maintenanceCostPerHour", e.target.value);
          }}
        />
      </Field>
      <p className="-mt-2 text-xs text-zinc-500">
        Sugerido automaticamente a partir de valor de aquisicao / vida util, mas pode ser
        ajustado livremente (taxa fixa).
      </p>

      <label className="flex items-center gap-2 text-sm font-medium text-zinc-800 dark:text-zinc-200">
        <input
          type="checkbox"
          checked={values.isActive}
          onChange={(e) => update("isActive", e.target.checked)}
        />
        Impressora ativa
      </label>

      {error && <p className="text-sm text-red-600 dark:text-red-400">{error}</p>}

      <button
        type="submit"
        disabled={loading}
        className="flex h-11 items-center justify-center rounded-full bg-foreground px-5 font-medium text-background transition-colors hover:bg-[#383838] disabled:opacity-60 dark:hover:bg-[#ccc]"
      >
        {loading ? "Salvando..." : submitLabel}
      </button>
    </form>
  );
}
