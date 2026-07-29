"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Field, inputClass } from "@/components/form/field";
import { formatBRL } from "@/lib/format";

export interface FixedExpenseItem {
  id: string;
  description: string;
  amount: number;
}

export function FixedExpensesPanel({
  month,
  expenses,
}: {
  month: string;
  expenses: FixedExpenseItem[];
}) {
  const router = useRouter();
  const [description, setDescription] = useState("");
  const [amount, setAmount] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await fetch("/api/fixed-expenses", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ description, amount, month }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error ?? "Nao foi possivel adicionar");
      }
      setDescription("");
      setAmount("");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Nao foi possivel adicionar");
    } finally {
      setLoading(false);
    }
  }

  async function handleDelete(id: string) {
    setDeletingId(id);
    try {
      const res = await fetch(`/api/fixed-expenses/${id}`, { method: "DELETE" });
      if (!res.ok) throw new Error();
      router.refresh();
    } catch {
      setError("Nao foi possivel remover");
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <div className="flex flex-col gap-3">
      {expenses.length === 0 ? (
        <p className="text-sm text-zinc-500">Nenhum custo fixo lancado neste mes.</p>
      ) : (
        <ul className="flex flex-col gap-2 text-sm">
          {expenses.map((expense) => (
            <li
              key={expense.id}
              className="flex items-center justify-between rounded-lg border border-black/[.06] px-3 py-2 dark:border-white/[.08]"
            >
              <span className="text-zinc-700 dark:text-zinc-300">{expense.description}</span>
              <div className="flex items-center gap-3">
                <span className="text-black dark:text-zinc-50">{formatBRL(expense.amount)}</span>
                <button
                  type="button"
                  onClick={() => handleDelete(expense.id)}
                  disabled={deletingId === expense.id}
                  className="text-xs text-red-600 hover:underline disabled:opacity-60 dark:text-red-400"
                >
                  Remover
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}

      <form onSubmit={handleSubmit} className="flex items-end gap-2">
        <div className="flex-1">
          <Field label="Descricao (ex: aluguel, assinatura)">
            <input
              required
              className={inputClass}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </Field>
        </div>
        <div className="w-32">
          <Field label="Valor (R$)">
            <input
              required
              type="number"
              min="0.01"
              step="0.01"
              className={inputClass}
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
            />
          </Field>
        </div>
        <button
          type="submit"
          disabled={loading}
          className="flex h-11 items-center justify-center rounded-full bg-foreground px-4 text-sm font-medium text-background transition-colors hover:bg-[#383838] disabled:opacity-60 dark:hover:bg-[#ccc]"
        >
          {loading ? "..." : "Adicionar"}
        </button>
      </form>
      {error && <p className="text-sm text-red-600 dark:text-red-400">{error}</p>}
    </div>
  );
}
