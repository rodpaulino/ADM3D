"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { nextStatusOptions, type OrderStatusValue } from "@/lib/orders/status-transitions";
import { formatOrderStatus } from "@/lib/format";

export function StatusActions({
  orderId,
  status,
}: {
  orderId: string;
  status: OrderStatusValue;
}) {
  const router = useRouter();
  const [loading, setLoading] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const options = nextStatusOptions(status);

  async function handleTransition(newStatus: OrderStatusValue) {
    if (newStatus === "CANCELLED" && !confirm("Cancelar este pedido?")) return;

    setError(null);
    setLoading(newStatus);
    try {
      const res = await fetch(`/api/orders/${orderId}/status`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: newStatus }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error ?? "Nao foi possivel mudar o status");
      }
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Nao foi possivel mudar o status");
    } finally {
      setLoading(null);
    }
  }

  if (options.length === 0) {
    return <p className="text-sm text-zinc-500">Pedido em estado final.</p>;
  }

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap gap-2">
        {options.map((option) => (
          <button
            key={option}
            type="button"
            onClick={() => handleTransition(option)}
            disabled={loading !== null}
            className={
              option === "CANCELLED"
                ? "flex h-9 items-center justify-center rounded-full border border-red-300 px-4 text-sm font-medium text-red-600 transition-colors hover:bg-red-50 disabled:opacity-60 dark:border-red-900 dark:text-red-400 dark:hover:bg-red-950"
                : "flex h-9 items-center justify-center rounded-full bg-foreground px-4 text-sm font-medium text-background transition-colors hover:bg-[#383838] disabled:opacity-60 dark:hover:bg-[#ccc]"
            }
          >
            {loading === option ? "Aplicando..." : `Mover para: ${formatOrderStatus(option)}`}
          </button>
        ))}
      </div>
      {error && <p className="text-sm text-red-600 dark:text-red-400">{error}</p>}
    </div>
  );
}
