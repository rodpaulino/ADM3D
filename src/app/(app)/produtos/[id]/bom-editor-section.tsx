"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { BomEditor, type BomRow, type MaterialOption } from "../bom-editor";

interface BomEditorSectionProps {
  productId: string;
  initialItems: BomRow[];
  materials: MaterialOption[];
}

export function BomEditorSection({ productId, initialItems, materials }: BomEditorSectionProps) {
  const router = useRouter();
  const [items, setItems] = useState<BomRow[]>(initialItems);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSave() {
    setError(null);
    setLoading(true);
    try {
      const res = await fetch(`/api/products/${productId}/bom`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(items.filter((item) => item.materialId && item.quantityUsed !== "")),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error ?? "Nao foi possivel salvar a composicao");
      }
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Nao foi possivel salvar a composicao");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex flex-col gap-3">
      <BomEditor items={items} onChange={setItems} materials={materials} />
      {error && <p className="text-sm text-red-600 dark:text-red-400">{error}</p>}
      <button
        type="button"
        onClick={handleSave}
        disabled={loading}
        className="flex h-10 w-fit items-center justify-center rounded-full bg-foreground px-4 text-sm font-medium text-background transition-colors hover:bg-[#383838] disabled:opacity-60 dark:hover:bg-[#ccc]"
      >
        {loading ? "Salvando..." : "Salvar composicao"}
      </button>
    </div>
  );
}
