"use client";

import { useState, type FormEvent } from "react";
import { Field, inputClass } from "@/components/form/field";

export interface CustomerFormValues {
  name: string;
  document: string;
  email: string;
  phone: string;
  addressCity: string;
  addressState: string;
}

const emptyValues: CustomerFormValues = {
  name: "",
  document: "",
  email: "",
  phone: "",
  addressCity: "",
  addressState: "",
};

interface CustomerFormProps {
  initialValues?: Partial<CustomerFormValues>;
  submitLabel: string;
  onSubmit: (values: CustomerFormValues) => Promise<void>;
}

export function CustomerForm({ initialValues, submitLabel, onSubmit }: CustomerFormProps) {
  const [values, setValues] = useState<CustomerFormValues>({ ...emptyValues, ...initialValues });
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  function update<K extends keyof CustomerFormValues>(key: K, value: CustomerFormValues[K]) {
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
      <Field label="Nome">
        <input
          required
          className={inputClass}
          value={values.name}
          onChange={(e) => update("name", e.target.value)}
        />
      </Field>

      <div className="grid grid-cols-2 gap-3">
        <Field label="E-mail (opcional)">
          <input
            type="email"
            className={inputClass}
            value={values.email}
            onChange={(e) => update("email", e.target.value)}
          />
        </Field>
        <Field label="Telefone (opcional)">
          <input
            className={inputClass}
            value={values.phone}
            onChange={(e) => update("phone", e.target.value)}
          />
        </Field>
      </div>

      <Field label="CPF/CNPJ (opcional)">
        <input
          className={inputClass}
          value={values.document}
          onChange={(e) => update("document", e.target.value)}
        />
      </Field>

      <div className="grid grid-cols-[1fr_80px] gap-3">
        <Field label="Cidade (opcional)">
          <input
            className={inputClass}
            value={values.addressCity}
            onChange={(e) => update("addressCity", e.target.value)}
          />
        </Field>
        <Field label="UF">
          <input
            maxLength={2}
            className={`${inputClass} uppercase`}
            value={values.addressState}
            onChange={(e) => update("addressState", e.target.value.toUpperCase())}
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
