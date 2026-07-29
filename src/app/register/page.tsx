"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Field, inputClass } from "@/components/form/field";

const initialState = {
  company: {
    tradeName: "",
    legalName: "",
    documentType: "CNPJ" as "CPF" | "CNPJ",
    documentNumber: "",
    email: "",
    phone: "",
    addressCity: "",
    addressState: "",
  },
  admin: {
    name: "",
    email: "",
    password: "",
  },
};

type CompanyState = typeof initialState.company;
type AdminState = typeof initialState.admin;

export default function RegisterPage() {
  const router = useRouter();
  const [form, setForm] = useState(initialState);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  function updateCompany<K extends keyof CompanyState>(key: K, value: CompanyState[K]) {
    setForm((prev) => ({ ...prev, company: { ...prev.company, [key]: value } }));
  }

  function updateAdmin<K extends keyof AdminState>(key: K, value: AdminState[K]) {
    setForm((prev) => ({ ...prev, admin: { ...prev.admin, [key]: value } }));
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });

      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error ?? "Nao foi possivel concluir o cadastro");
      }

      router.push("/dashboard");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Nao foi possivel concluir o cadastro");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex flex-1 items-center justify-center bg-zinc-50 px-6 py-12 dark:bg-black">
      <div className="w-full max-w-lg rounded-2xl border border-black/[.08] bg-white p-8 dark:border-white/[.145] dark:bg-zinc-950">
        <h1 className="mb-1 text-2xl font-semibold text-black dark:text-zinc-50">
          Cadastre sua empresa
        </h1>
        <p className="mb-6 text-sm text-zinc-600 dark:text-zinc-400">
          Voce sera o administrador do seu tenant no ADM3D.
        </p>

        <form onSubmit={handleSubmit} className="flex flex-col gap-6">
          <fieldset className="flex flex-col gap-4">
            <legend className="mb-1 text-xs font-semibold uppercase tracking-wide text-zinc-500">
              Empresa
            </legend>

            <Field label="Nome fantasia">
              <input
                required
                className={inputClass}
                value={form.company.tradeName}
                onChange={(e) => updateCompany("tradeName", e.target.value)}
              />
            </Field>

            <Field label="Razao social">
              <input
                required
                className={inputClass}
                value={form.company.legalName}
                onChange={(e) => updateCompany("legalName", e.target.value)}
              />
            </Field>

            <div className="grid grid-cols-[120px_1fr] gap-3">
              <Field label="Documento">
                <select
                  className={inputClass}
                  value={form.company.documentType}
                  onChange={(e) =>
                    updateCompany("documentType", e.target.value as "CPF" | "CNPJ")
                  }
                >
                  <option value="CNPJ">CNPJ</option>
                  <option value="CPF">CPF</option>
                </select>
              </Field>
              <Field label="Numero">
                <input
                  required
                  className={inputClass}
                  value={form.company.documentNumber}
                  onChange={(e) => updateCompany("documentNumber", e.target.value)}
                  placeholder={
                    form.company.documentType === "CPF"
                      ? "000.000.000-00"
                      : "00.000.000/0000-00"
                  }
                />
              </Field>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <Field label="E-mail da empresa">
                <input
                  type="email"
                  required
                  className={inputClass}
                  value={form.company.email}
                  onChange={(e) => updateCompany("email", e.target.value)}
                />
              </Field>
              <Field label="Telefone">
                <input
                  required
                  className={inputClass}
                  value={form.company.phone}
                  onChange={(e) => updateCompany("phone", e.target.value)}
                />
              </Field>
            </div>

            <div className="grid grid-cols-[1fr_80px] gap-3">
              <Field label="Cidade">
                <input
                  className={inputClass}
                  value={form.company.addressCity}
                  onChange={(e) => updateCompany("addressCity", e.target.value)}
                />
              </Field>
              <Field label="UF">
                <input
                  maxLength={2}
                  className={`${inputClass} uppercase`}
                  value={form.company.addressState}
                  onChange={(e) => updateCompany("addressState", e.target.value.toUpperCase())}
                />
              </Field>
            </div>
          </fieldset>

          <fieldset className="flex flex-col gap-4">
            <legend className="mb-1 text-xs font-semibold uppercase tracking-wide text-zinc-500">
              Administrador
            </legend>

            <Field label="Seu nome">
              <input
                required
                className={inputClass}
                value={form.admin.name}
                onChange={(e) => updateAdmin("name", e.target.value)}
              />
            </Field>
            <Field label="Seu e-mail (login)">
              <input
                type="email"
                required
                className={inputClass}
                value={form.admin.email}
                onChange={(e) => updateAdmin("email", e.target.value)}
              />
            </Field>
            <Field label="Senha (minimo 8 caracteres)">
              <input
                type="password"
                required
                minLength={8}
                className={inputClass}
                value={form.admin.password}
                onChange={(e) => updateAdmin("password", e.target.value)}
              />
            </Field>
          </fieldset>

          {error && <p className="text-sm text-red-600 dark:text-red-400">{error}</p>}

          <button
            type="submit"
            disabled={loading}
            className="flex h-11 items-center justify-center rounded-full bg-foreground px-5 font-medium text-background transition-colors hover:bg-[#383838] disabled:opacity-60 dark:hover:bg-[#ccc]"
          >
            {loading ? "Criando conta..." : "Criar conta"}
          </button>
        </form>

        <p className="mt-6 text-center text-sm text-zinc-600 dark:text-zinc-400">
          Ja tem conta?{" "}
          <Link href="/login" className="font-medium text-black dark:text-zinc-50">
            Entrar
          </Link>
        </p>
      </div>
    </div>
  );
}
