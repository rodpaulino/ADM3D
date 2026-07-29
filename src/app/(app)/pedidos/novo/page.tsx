"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Field, inputClass } from "@/components/form/field";
import { formatBRL } from "@/lib/format";

interface CustomerOption {
  id: string;
  name: string;
}

interface ProductOption {
  id: string;
  sku: string;
  name: string;
  listPrice: string | null;
}

interface ItemRow {
  productId: string;
  quantity: string;
  unitPrice: string;
}

export default function NewOrderPage() {
  const router = useRouter();
  const [customers, setCustomers] = useState<CustomerOption[]>([]);
  const [products, setProducts] = useState<ProductOption[]>([]);
  const [loaded, setLoaded] = useState(false);

  const [customerId, setCustomerId] = useState("");
  const [notes, setNotes] = useState("");
  const [items, setItems] = useState<ItemRow[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    async function load() {
      const [customersRes, productsRes] = await Promise.all([
        fetch("/api/customers"),
        fetch("/api/products"),
      ]);
      const customersData = (await customersRes.json()) as { customers: CustomerOption[] };
      const productsData = (await productsRes.json()) as {
        products: { id: string; sku: string; name: string; listPrice: string | null }[];
      };
      setCustomers(customersData.customers ?? []);
      setProducts(productsData.products ?? []);
      setCustomerId(customersData.customers?.[0]?.id ?? "");
      setLoaded(true);
    }
    load();
  }, []);

  function addItem() {
    const firstProduct = products[0];
    if (!firstProduct) return;
    setItems((prev) => [
      ...prev,
      {
        productId: firstProduct.id,
        quantity: "1",
        unitPrice: firstProduct.listPrice ?? "0",
      },
    ]);
  }

  function updateItem(index: number, patch: Partial<ItemRow>) {
    setItems((prev) => prev.map((row, i) => (i === index ? { ...row, ...patch } : row)));
  }

  function handleProductChange(index: number, productId: string) {
    const product = products.find((p) => p.id === productId);
    updateItem(index, { productId, unitPrice: product?.listPrice ?? "0" });
  }

  function removeItem(index: number) {
    setItems((prev) => prev.filter((_, i) => i !== index));
  }

  const total = items.reduce(
    (sum, item) => sum + Number(item.unitPrice || 0) * Number(item.quantity || 0),
    0,
  );

  async function handleSubmit() {
    setError(null);

    if (!customerId) {
      setError("Selecione um cliente");
      return;
    }
    if (items.length === 0) {
      setError("Adicione pelo menos um item");
      return;
    }

    setLoading(true);
    try {
      const res = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          customerId,
          notes,
          items: items.map((item) => ({
            productId: item.productId,
            quantity: item.quantity,
            unitPrice: item.unitPrice,
          })),
        }),
      });

      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error ?? "Nao foi possivel criar o pedido");
      }

      const data = (await res.json()) as { order: { id: string } };
      router.push(`/pedidos/${data.order.id}`);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Nao foi possivel criar o pedido");
    } finally {
      setLoading(false);
    }
  }

  if (!loaded) {
    return <div className="flex-1 px-6 py-8 text-sm text-zinc-500">Carregando...</div>;
  }

  if (customers.length === 0 || products.length === 0) {
    return (
      <div className="flex flex-1 flex-col gap-3 px-6 py-8">
        <h1 className="text-xl font-semibold text-black dark:text-zinc-50">Novo pedido</h1>
        <p className="text-sm text-zinc-600 dark:text-zinc-400">
          Cadastre pelo menos um cliente e um produto antes de criar um pedido.
        </p>
        <div className="flex gap-4 text-sm font-medium text-black dark:text-zinc-50">
          <Link href="/clientes" className="hover:underline">
            Ir para Clientes
          </Link>
          <Link href="/produtos" className="hover:underline">
            Ir para Produtos
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-1 flex-col gap-6 px-6 py-8">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-semibold text-black dark:text-zinc-50">Novo pedido</h1>
        <Link href="/pedidos" className="text-sm text-zinc-600 hover:underline dark:text-zinc-400">
          Voltar
        </Link>
      </div>

      <div className="max-w-2xl">
        <Field label="Cliente">
          <select
            className={inputClass}
            value={customerId}
            onChange={(e) => setCustomerId(e.target.value)}
          >
            {customers.map((customer) => (
              <option key={customer.id} value={customer.id}>
                {customer.name}
              </option>
            ))}
          </select>
        </Field>
      </div>

      <div className="max-w-2xl">
        <div className="mb-2 flex items-center justify-between">
          <h2 className="text-sm font-semibold text-black dark:text-zinc-50">Itens</h2>
          <button
            type="button"
            onClick={addItem}
            className="text-sm font-medium text-black hover:underline dark:text-zinc-50"
          >
            + Adicionar item
          </button>
        </div>

        {items.length === 0 ? (
          <p className="text-sm text-zinc-500">Nenhum item adicionado.</p>
        ) : (
          <div className="flex flex-col gap-3">
            {items.map((item, index) => {
              const subtotal = Number(item.unitPrice || 0) * Number(item.quantity || 0);
              return (
                <div
                  key={index}
                  className="flex items-end gap-2 rounded-xl border border-black/[.08] p-3 dark:border-white/[.145]"
                >
                  <div className="flex-1">
                    <Field label="Produto">
                      <select
                        className={inputClass}
                        value={item.productId}
                        onChange={(e) => handleProductChange(index, e.target.value)}
                      >
                        {products.map((product) => (
                          <option key={product.id} value={product.id}>
                            {product.sku} · {product.name}
                          </option>
                        ))}
                      </select>
                    </Field>
                  </div>
                  <div className="w-20">
                    <Field label="Qtd">
                      <input
                        type="number"
                        min="1"
                        step="1"
                        className={inputClass}
                        value={item.quantity}
                        onChange={(e) => updateItem(index, { quantity: e.target.value })}
                      />
                    </Field>
                  </div>
                  <div className="w-28">
                    <Field label="Preco unit.">
                      <input
                        type="number"
                        min="0"
                        step="0.01"
                        className={inputClass}
                        value={item.unitPrice}
                        onChange={(e) => updateItem(index, { unitPrice: e.target.value })}
                      />
                    </Field>
                  </div>
                  <p className="h-11 w-24 shrink-0 text-right text-sm leading-[44px] text-zinc-700 dark:text-zinc-300">
                    {formatBRL(subtotal)}
                  </p>
                  <button
                    type="button"
                    onClick={() => removeItem(index)}
                    className="h-11 px-2 text-sm text-red-600 hover:underline dark:text-red-400"
                  >
                    Remover
                  </button>
                </div>
              );
            })}
          </div>
        )}

        <p className="mt-3 text-right text-lg font-semibold text-black dark:text-zinc-50">
          Total: {formatBRL(total)}
        </p>
      </div>

      <div className="max-w-2xl">
        <Field label="Observacoes (opcional)">
          <textarea
            className={`${inputClass} h-20 py-2`}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
          />
        </Field>
      </div>

      {error && <p className="max-w-2xl text-sm text-red-600 dark:text-red-400">{error}</p>}

      <button
        type="button"
        onClick={handleSubmit}
        disabled={loading}
        className="flex h-11 w-fit items-center justify-center rounded-full bg-foreground px-5 font-medium text-background transition-colors hover:bg-[#383838] disabled:opacity-60 dark:hover:bg-[#ccc]"
      >
        {loading ? "Criando..." : "Criar orcamento"}
      </button>
    </div>
  );
}
