"use client";

import { useState, type FormEvent } from "react";
import { Field, inputClass } from "@/components/form/field";

export interface MaterialFormValues {
  kind: "FDM" | "RESIN" | "OTHER";
  manufacturer: string;
  colorSpec: string;
  unit: "GRAM" | "ML" | "UNIT";
  totalQuantityPurchased: string;
  purchasePrice: string;
  manufactureDate: string;
  expiryDate: string;
}

const emptyValues: MaterialFormValues = {
  kind: "FDM",
  manufacturer: "",
  colorSpec: "",
  unit: "GRAM",
  totalQuantityPurchased: "",
  purchasePrice: "",
  manufactureDate: "",
  expiryDate: "",
};

interface MaterialFormProps {
  initialValues?: Partial<MaterialFormValues>;
  submitLabel: string;
  onSubmit: (values: MaterialFormValues) => Promise<void>;
}

export function MaterialForm({ initialValues, submitLabel, onSubmit }: MaterialFormProps) {
  const [values, setValues] = useState<MaterialFormValues>({ ...emptyValues, ...initialValues });
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  function update<K extends keyof MaterialFormValues>(key: K, value: MaterialFormValues[K]) {
    setValues((prev) => ({ ...prev, [key]: value }));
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
        <Field label="Tipo de impressao">
          <select
            className={inputClass}
            value={values.kind}
            onChange={(e) => update("kind", e.target.value as MaterialFormValues["kind"])}
          >
            <option value="FDM">FDM (Filamento)</option>
            <option value="RESIN">Resina</option>
            <option value="OTHER">Outros</option>
          </select>
        </Field>
        <Field label="Unidade">
          <select
            className={inputClass}
            value={values.unit}
            onChange={(e) => update("unit", e.target.value as MaterialFormValues["unit"])}
          >
            <option value="GRAM">Gramas (g)</option>
            <option value="ML">Mililitros (ml)</option>
            <option value="UNIT">Unidade (un)</option>
          </select>
        </Field>
      </div>

      <Field label="Fabricante/Marca">
        <input
          required
          className={inputClass}
          value={values.manufacturer}
          onChange={(e) => update("manufacturer", e.target.value)}
          placeholder="Ex: Sunlu"
        />
      </Field>

      <Field label="Cor e especificacao">
        <input
          required
          className={inputClass}
          value={values.colorSpec}
          onChange={(e) => update("colorSpec", e.target.value)}
          placeholder="Ex: PLA Silk Gold"
        />
      </Field>

      <div className="grid grid-cols-2 gap-3">
        <Field label="Quantidade comprada / capacidade total">
          <input
            required
            type="number"
            step="0.001"
            min="0.001"
            className={inputClass}
            value={values.totalQuantityPurchased}
            onChange={(e) => update("totalQuantityPurchased", e.target.value)}
          />
        </Field>
        <Field label="Valor pago (R$)">
          <input
            required
            type="number"
            step="0.01"
            min="0"
            className={inputClass}
            value={values.purchasePrice}
            onChange={(e) => update("purchasePrice", e.target.value)}
          />
        </Field>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <Field label="Data de fabricacao (opcional)">
          <input
            type="date"
            className={inputClass}
            value={values.manufactureDate}
            onChange={(e) => update("manufactureDate", e.target.value)}
          />
        </Field>
        <Field label="Data de validade (opcional)">
          <input
            type="date"
            className={inputClass}
            value={values.expiryDate}
            onChange={(e) => update("expiryDate", e.target.value)}
          />
        </Field>
      </div>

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
