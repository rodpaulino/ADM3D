"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ProductForm, type ProductFormValues, type CategoryOption } from "../product-form";

interface ProductEditFormProps {
  productId: string;
  categories: CategoryOption[];
  initialValues: ProductFormValues;
}

export function ProductEditForm({ productId, categories, initialValues }: ProductEditFormProps) {
  const router = useRouter();
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  async function handleSubmit(values: ProductFormValues) {
    const res = await fetch(`/api/products/${productId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(values),
    });

    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      throw new Error(data.error ?? "Nao foi possivel salvar");
    }

    router.refresh();
  }

  async function handleDelete() {
    if (!confirm("Excluir este produto? Essa acao nao pode ser desfeita.")) return;

    setDeleting(true);
    setDeleteError(null);
    try {
      const res = await fetch(`/api/products/${productId}`, { method: "DELETE" });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error ?? "Nao foi possivel excluir");
      }
      router.push("/produtos");
      router.refresh();
    } catch (err) {
      setDeleteError(err instanceof Error ? err.message : "Nao foi possivel excluir");
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <ProductForm
        categories={categories}
        initialValues={initialValues}
        submitLabel="Salvar alteracoes"
        onSubmit={handleSubmit}
      />

      <div className="border-t border-black/[.08] pt-4 dark:border-white/[.145]">
        {deleteError && (
          <p className="mb-2 text-sm text-red-600 dark:text-red-400">{deleteError}</p>
        )}
        <button
          type="button"
          onClick={handleDelete}
          disabled={deleting}
          className="text-sm font-medium text-red-600 hover:underline disabled:opacity-60 dark:text-red-400"
        >
          {deleting ? "Excluindo..." : "Excluir produto"}
        </button>
      </div>
    </div>
  );
}
