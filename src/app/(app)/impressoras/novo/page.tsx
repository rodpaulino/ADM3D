"use client";

import { useRouter } from "next/navigation";
import Link from "next/link";
import { PrinterForm, type PrinterFormValues } from "../printer-form";

export default function NewPrinterPage() {
  const router = useRouter();

  async function handleSubmit(values: PrinterFormValues) {
    const res = await fetch("/api/printers", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(values),
    });

    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      throw new Error(data.error ?? "Nao foi possivel criar a impressora");
    }

    router.push("/impressoras");
    router.refresh();
  }

  return (
    <div className="flex flex-1 flex-col gap-4 px-6 py-8">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-semibold text-black dark:text-zinc-50">Nova impressora</h1>
        <Link
          href="/impressoras"
          className="text-sm text-zinc-600 hover:underline dark:text-zinc-400"
        >
          Voltar
        </Link>
      </div>
      <div className="max-w-xl">
        <PrinterForm submitLabel="Criar impressora" onSubmit={handleSubmit} />
      </div>
    </div>
  );
}
