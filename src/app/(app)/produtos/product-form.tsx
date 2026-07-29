"use client";

import { useState, type FormEvent } from "react";
import { Field, inputClass } from "@/components/form/field";

export interface ProductFormValues {
  categoryId: string;
  name: string;
  description: string;
  printTimeMinutes: string;
  postProcessingTimeMinutes: string;
  trackFinishedStock: boolean;
  finishedStockQuantity: string;
}

const emptyValues: ProductFormValues = {
  categoryId: "",
  name: "",
  description: "",
  printTimeMinutes: "",
  postProcessingTimeMinutes: "0",
  trackFinishedStock: false,
  finishedStockQuantity: "0",
};

export interface CategoryOption {
  id: string;
  name: string;
  codePrefix: string;
}

interface ProductFormProps {
  initialValues?: Partial<ProductFormValues>;
  categories: CategoryOption[];
  submitLabel: string;
  onSubmit: (values: ProductFormValues) => Promise<void>;
}

export function ProductForm({ initialValues, categories, submitLabel, onSubmit }: ProductFormProps) {
  const [values, setValues] = useState<ProductFormValues>({
    ...emptyValues,
    categoryId: categories[0]?.id ?? "",
    ...initialValues,
  });
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  function update<K extends keyof ProductFormValues>(key: K, value: ProductFormValues[K]) {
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
      <Field label="Categoria">
        <select
          required
          className={inputClass}
          value={values.categoryId}
          onChange={(e) => update("categoryId", e.target.value)}
        >
          {categories.length === 0 && <option value="">Nenhuma categoria cadastrada</option>}
          {categories.map((category) => (
            <option key={category.id} value={category.id}>
              {category.name} ({category.codePrefix})
            </option>
          ))}
        </select>
      </Field>

      <Field label="Nome do produto">
        <input
          required
          className={inputClass}
          value={values.name}
          onChange={(e) => update("name", e.target.value)}
        />
      </Field>

      <Field label="Instrucoes / descricao (opcional)">
        <textarea
          className={`${inputClass} h-24 py-2`}
          value={values.description}
          onChange={(e) => update("description", e.target.value)}
        />
      </Field>

      <div className="grid grid-cols-2 gap-3">
        <Field label="Tempo de impressao (min)">
          <input
            required
            type="number"
            min="1"
            step="1"
            className={inputClass}
            value={values.printTimeMinutes}
            onChange={(e) => update("printTimeMinutes", e.target.value)}
          />
        </Field>
        <Field label="Tempo de pos-processamento (min)">
          <input
            required
            type="number"
            min="0"
            step="1"
            className={inputClass}
            value={values.postProcessingTimeMinutes}
            onChange={(e) => update("postProcessingTimeMinutes", e.target.value)}
          />
        </Field>
      </div>

      <label className="flex items-center gap-2 text-sm font-medium text-zinc-800 dark:text-zinc-200">
        <input
          type="checkbox"
          checked={values.trackFinishedStock}
          onChange={(e) => update("trackFinishedStock", e.target.checked)}
        />
        Controlar estoque de produto acabado (pronta entrega)
      </label>

      {values.trackFinishedStock && (
        <Field label="Estoque acabado inicial">
          <input
            type="number"
            min="0"
            step="1"
            className={inputClass}
            value={values.finishedStockQuantity}
            onChange={(e) => update("finishedStockQuantity", e.target.value)}
          />
        </Field>
      )}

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
