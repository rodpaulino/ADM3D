"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Field, inputClass } from "@/components/form/field";
import { formatNumber, formatUnit } from "@/lib/format";

type MovementType = "IN" | "OUT" | "ADJUSTMENT";
type MovementReason =
  | "PURCHASE"
  | "PRODUCTION_CONSUMPTION"
  | "MANUAL_ADJUSTMENT"
  | "ORDER_CANCEL_RETURN";

const TYPE_LABELS: Record<MovementType, string> = {
  IN: "Entrada",
  OUT: "Saida",
  ADJUSTMENT: "Ajuste (corrige o estoque)",
};

const REASON_LABELS: Record<MovementReason, string> = {
  PURCHASE: "Compra",
  PRODUCTION_CONSUMPTION: "Consumo em producao",
  MANUAL_ADJUSTMENT: "Ajuste manual",
  ORDER_CANCEL_RETURN: "Devolucao de pedido cancelado",
};

const DEFAULT_REASON: Record<MovementType, MovementReason> = {
  IN: "PURCHASE",
  OUT: "PRODUCTION_CONSUMPTION",
  ADJUSTMENT: "MANUAL_ADJUSTMENT",
};

export interface MovementItem {
  id: string;
  type: MovementType;
  reason: MovementReason;
  quantity: string;
  createdAt: string;
}

interface StockPanelProps {
  materialId: string;
  currentStock: string;
  unit: string;
  movements: MovementItem[];
}

export function StockPanel({ materialId, currentStock, unit, movements }: StockPanelProps) {
  const router = useRouter();
  const [type, setType] = useState<MovementType>("IN");
  const [reason, setReason] = useState<MovementReason>("PURCHASE");
  const [quantity, setQuantity] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  function handleTypeChange(nextType: MovementType) {
    setType(nextType);
    setReason(DEFAULT_REASON[nextType]);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const res = await fetch(`/api/materials/${materialId}/stock-movements`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ type, reason, quantity }),
      });

      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error ?? "Nao foi possivel registrar o movimento");
      }

      setQuantity("");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Nao foi possivel registrar o movimento");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="rounded-xl border border-black/[.08] p-4 dark:border-white/[.145]">
        <p className="text-xs uppercase tracking-wide text-zinc-500">Estoque atual</p>
        <p className="text-2xl font-semibold text-black dark:text-zinc-50">
          {formatNumber(currentStock)} {formatUnit(unit)}
        </p>
      </div>

      <form
        onSubmit={handleSubmit}
        className="flex flex-col gap-3 rounded-xl border border-black/[.08] p-4 dark:border-white/[.145]"
      >
        <p className="text-sm font-medium text-black dark:text-zinc-50">Registrar movimento</p>

        <div className="grid grid-cols-2 gap-3">
          <Field label="Tipo">
            <select
              className={inputClass}
              value={type}
              onChange={(e) => handleTypeChange(e.target.value as MovementType)}
            >
              {(Object.keys(TYPE_LABELS) as MovementType[]).map((key) => (
                <option key={key} value={key}>
                  {TYPE_LABELS[key]}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Motivo">
            <select
              className={inputClass}
              value={reason}
              onChange={(e) => setReason(e.target.value as MovementReason)}
            >
              {(Object.keys(REASON_LABELS) as MovementReason[]).map((key) => (
                <option key={key} value={key}>
                  {REASON_LABELS[key]}
                </option>
              ))}
            </select>
          </Field>
        </div>

        <Field label={type === "ADJUSTMENT" ? "Quantidade (aceita negativo)" : "Quantidade"}>
          <input
            required
            type="number"
            step="0.001"
            className={inputClass}
            value={quantity}
            onChange={(e) => setQuantity(e.target.value)}
          />
        </Field>

        {error && <p className="text-sm text-red-600 dark:text-red-400">{error}</p>}

        <button
          type="submit"
          disabled={loading}
          className="flex h-10 items-center justify-center rounded-full bg-foreground px-4 text-sm font-medium text-background transition-colors hover:bg-[#383838] disabled:opacity-60 dark:hover:bg-[#ccc]"
        >
          {loading ? "Salvando..." : "Registrar"}
        </button>
      </form>

      <div>
        <p className="mb-2 text-sm font-medium text-black dark:text-zinc-50">Historico</p>
        {movements.length === 0 ? (
          <p className="text-sm text-zinc-500">Nenhum movimento ainda.</p>
        ) : (
          <ul className="flex flex-col gap-2 text-sm">
            {movements.map((movement) => (
              <li
                key={movement.id}
                className="flex items-center justify-between rounded-lg border border-black/[.06] px-3 py-2 dark:border-white/[.08]"
              >
                <div>
                  <p className="font-medium text-black dark:text-zinc-50">
                    {TYPE_LABELS[movement.type]}
                  </p>
                  <p className="text-xs text-zinc-500">
                    {REASON_LABELS[movement.reason]} ·{" "}
                    {new Date(movement.createdAt).toLocaleString("pt-BR")}
                  </p>
                </div>
                <p
                  className={
                    Number(movement.quantity) < 0
                      ? "text-red-600 dark:text-red-400"
                      : "text-emerald-600 dark:text-emerald-400"
                  }
                >
                  {Number(movement.quantity) > 0 ? "+" : ""}
                  {formatNumber(movement.quantity)} {formatUnit(unit)}
                </p>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
