"use client";

import { useRouter } from "next/navigation";
import Link from "next/link";
import { CustomerForm, type CustomerFormValues } from "../customer-form";

export default function NewCustomerPage() {
  const router = useRouter();

  async function handleSubmit(values: CustomerFormValues) {
    const res = await fetch("/api/customers", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(values),
    });

    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      throw new Error(data.error ?? "Nao foi possivel criar o cliente");
    }

    router.push("/clientes");
    router.refresh();
  }

  return (
    <div className="flex flex-1 flex-col gap-4 px-6 py-8">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-semibold text-black dark:text-zinc-50">Novo cliente</h1>
        <Link
          href="/clientes"
          className="text-sm text-zinc-600 hover:underline dark:text-zinc-400"
        >
          Voltar
        </Link>
      </div>
      <div className="max-w-xl">
        <CustomerForm submitLabel="Criar cliente" onSubmit={handleSubmit} />
      </div>
    </div>
  );
}
