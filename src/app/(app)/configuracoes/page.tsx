import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/current-user";
import { withTenantContext } from "@/lib/db/tenant-client";
import { SettingsForm } from "./settings-form";

export default async function SettingsPage() {
  const current = await getCurrentUser();
  if (!current) redirect("/login");

  const company = await withTenantContext(current.companyId, (tx) =>
    tx.company.findUnique({ where: { id: current.companyId } }),
  );
  if (!company) redirect("/login");

  const initialValues = {
    kwhPrice: company.kwhPrice.toString(),
    makerHourlyRate: company.makerHourlyRate.toString(),
    defaultProfitMarginPct: company.defaultProfitMarginPct.toString(),
    defaultTaxPct: company.defaultTaxPct.toString(),
  };

  return (
    <div className="flex flex-1 flex-col gap-6 px-6 py-8">
      <h1 className="text-xl font-semibold text-black dark:text-zinc-50">
        Configuracoes de precificacao
      </h1>
      <SettingsForm initialValues={initialValues} />
    </div>
  );
}
