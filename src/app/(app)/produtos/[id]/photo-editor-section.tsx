"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { PhotoEditor } from "../photo-editor";

interface PhotoEditorSectionProps {
  productId: string;
  initialUrls: string[];
}

export function PhotoEditorSection({ productId, initialUrls }: PhotoEditorSectionProps) {
  const router = useRouter();
  const [urls, setUrls] = useState<string[]>(initialUrls);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSave() {
    setError(null);
    setLoading(true);
    try {
      const res = await fetch(`/api/products/${productId}/photos`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(urls.filter((url) => url.trim() !== "")),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error ?? "Nao foi possivel salvar as fotos");
      }
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Nao foi possivel salvar as fotos");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex flex-col gap-3">
      <PhotoEditor urls={urls} onChange={setUrls} />
      {error && <p className="text-sm text-red-600 dark:text-red-400">{error}</p>}
      <button
        type="button"
        onClick={handleSave}
        disabled={loading}
        className="flex h-10 w-fit items-center justify-center rounded-full bg-foreground px-4 text-sm font-medium text-background transition-colors hover:bg-[#383838] disabled:opacity-60 dark:hover:bg-[#ccc]"
      >
        {loading ? "Salvando..." : "Salvar fotos"}
      </button>
    </div>
  );
}
