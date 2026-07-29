"use client";

import { useRouter } from "next/navigation";
import Link from "next/link";
import { MaterialForm, type MaterialFormValues } from "../material-form";

export default function NewMaterialPage() {
  const router = useRouter();

  async function handleSubmit(values: MaterialFormValues) {
    const res = await fetch("/api/materials", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(values),
    });

    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      throw new Error(data.error ?? "Nao foi possivel criar o insumo");
    }

    router.push("/materiais");
    router.refresh();
  }

  return (
    <div className="flex flex-1 flex-col gap-4 px-6 py-8">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-semibold text-black dark:text-zinc-50">Novo insumo</h1>
        <Link
          href="/materiais"
          className="text-sm text-zinc-600 hover:underline dark:text-zinc-400"
        >
          Voltar
        </Link>
      </div>
      <div className="max-w-xl">
        <MaterialForm submitLabel="Criar insumo" onSubmit={handleSubmit} />
      </div>
    </div>
  );
}
