"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Field, inputClass } from "@/components/form/field";
import { suggestCategoryPrefix } from "@/lib/products/sku";

export function NewCategoryForm() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [codePrefix, setCodePrefix] = useState("");
  const [prefixTouched, setPrefixTouched] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  function handleNameChange(value: string) {
    setName(value);
    if (!prefixTouched) {
      setCodePrefix(suggestCategoryPrefix(value));
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const res = await fetch("/api/product-categories", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, codePrefix }),
      });

      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error ?? "Nao foi possivel criar a categoria");
      }

      setName("");
      setCodePrefix("");
      setPrefixTouched(false);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Nao foi possivel criar a categoria");
    } finally {
      setLoading(false);
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="flex flex-col gap-3 rounded-xl border border-black/[.08] p-4 dark:border-white/[.145]"
    >
      <p className="text-sm font-medium text-black dark:text-zinc-50">Nova categoria</p>
      <div className="flex gap-3">
        <div className="flex-1">
          <Field label="Nome">
            <input
              required
              className={inputClass}
              value={name}
              onChange={(e) => handleNameChange(e.target.value)}
              placeholder="Ex: Decoracao"
            />
          </Field>
        </div>
        <div className="w-24">
          <Field label="Codigo">
            <input
              required
              maxLength={3}
              className={`${inputClass} uppercase`}
              value={codePrefix}
              onChange={(e) => {
                setPrefixTouched(true);
                setCodePrefix(e.target.value.toUpperCase());
              }}
            />
          </Field>
        </div>
      </div>

      {error && <p className="text-sm text-red-600 dark:text-red-400">{error}</p>}

      <button
        type="submit"
        disabled={loading}
        className="flex h-10 items-center justify-center rounded-full bg-foreground px-4 text-sm font-medium text-background transition-colors hover:bg-[#383838] disabled:opacity-60 dark:hover:bg-[#ccc]"
      >
        {loading ? "Criando..." : "Criar categoria"}
      </button>
    </form>
  );
}
