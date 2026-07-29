"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { inputClass } from "@/components/form/field";

export interface CategoryItem {
  id: string;
  name: string;
  codePrefix: string;
  productsCount: number;
}

export function CategoryList({ categories }: { categories: CategoryItem[] }) {
  if (categories.length === 0) {
    return <p className="text-sm text-zinc-600 dark:text-zinc-400">Nenhuma categoria ainda.</p>;
  }

  return (
    <div className="max-w-2xl overflow-x-auto rounded-xl border border-black/[.08] dark:border-white/[.145]">
      <table className="w-full text-left text-sm">
        <thead className="bg-black/[.03] text-xs uppercase tracking-wide text-zinc-500 dark:bg-white/[.04]">
          <tr>
            <th className="px-4 py-3 font-medium">Codigo</th>
            <th className="px-4 py-3 font-medium">Nome</th>
            <th className="px-4 py-3 font-medium">Produtos</th>
            <th className="px-4 py-3 font-medium" />
          </tr>
        </thead>
        <tbody className="divide-y divide-black/[.06] dark:divide-white/[.08]">
          {categories.map((category) => (
            <CategoryRow key={category.id} category={category} />
          ))}
        </tbody>
      </table>
    </div>
  );
}

function CategoryRow({ category }: { category: CategoryItem }) {
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(category.name);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSave() {
    setError(null);
    setLoading(true);
    try {
      const res = await fetch(`/api/product-categories/${category.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error ?? "Nao foi possivel salvar");
      }
      setEditing(false);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Nao foi possivel salvar");
    } finally {
      setLoading(false);
    }
  }

  async function handleDelete() {
    if (!confirm(`Excluir a categoria "${category.name}"?`)) return;
    setError(null);
    setLoading(true);
    try {
      const res = await fetch(`/api/product-categories/${category.id}`, { method: "DELETE" });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error ?? "Nao foi possivel excluir");
      }
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Nao foi possivel excluir");
      setLoading(false);
    }
  }

  return (
    <tr className="align-top hover:bg-black/[.02] dark:hover:bg-white/[.03]">
      <td className="px-4 py-3 font-mono text-zinc-700 dark:text-zinc-300">
        {category.codePrefix}
      </td>
      <td className="px-4 py-3">
        {editing ? (
          <input
            className={`${inputClass} h-9`}
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
        ) : (
          <span className="text-black dark:text-zinc-50">{category.name}</span>
        )}
        {error && <p className="mt-1 text-xs text-red-600 dark:text-red-400">{error}</p>}
      </td>
      <td className="px-4 py-3 text-zinc-700 dark:text-zinc-300">{category.productsCount}</td>
      <td className="px-4 py-3 text-right">
        {editing ? (
          <div className="flex justify-end gap-3 text-sm">
            <button
              type="button"
              disabled={loading}
              onClick={handleSave}
              className="font-medium text-black hover:underline disabled:opacity-60 dark:text-zinc-50"
            >
              Salvar
            </button>
            <button
              type="button"
              onClick={() => {
                setEditing(false);
                setName(category.name);
              }}
              className="text-zinc-500 hover:underline"
            >
              Cancelar
            </button>
          </div>
        ) : (
          <div className="flex justify-end gap-3 text-sm">
            <button
              type="button"
              onClick={() => setEditing(true)}
              className="font-medium text-black hover:underline dark:text-zinc-50"
            >
              Renomear
            </button>
            <button
              type="button"
              disabled={loading}
              onClick={handleDelete}
              className="text-red-600 hover:underline disabled:opacity-60 dark:text-red-400"
            >
              Excluir
            </button>
          </div>
        )}
      </td>
    </tr>
  );
}
