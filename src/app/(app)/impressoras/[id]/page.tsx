import { notFound, redirect } from "next/navigation";
import Link from "next/link";
import { getCurrentUser } from "@/lib/auth/current-user";
import { withTenantContext } from "@/lib/db/tenant-client";
import { PrinterEditForm } from "./printer-edit-form";

interface PageProps {
  params: Promise<{ id: string }>;
}

export default async function PrinterDetailPage({ params }: PageProps) {
  const current = await getCurrentUser();
  if (!current) redirect("/login");

  const { id } = await params;

  const printer = await withTenantContext(current.companyId, (tx) =>
    tx.printer.findUnique({ where: { id } }),
  );
  if (!printer) notFound();

  const initialValues = {
    name: printer.name,
    type: printer.type,
    powerKw: printer.powerKw.toString(),
    acquisitionCost: printer.acquisitionCost?.toString() ?? "",
    estimatedLifetimeHours: printer.estimatedLifetimeHours?.toString() ?? "",
    maintenanceCostPerHour: printer.maintenanceCostPerHour.toString(),
    isActive: printer.isActive,
  };

  return (
    <div className="flex flex-1 flex-col gap-4 px-6 py-8">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-semibold text-black dark:text-zinc-50">
          Editar impressora
        </h1>
        <Link
          href="/impressoras"
          className="text-sm text-zinc-600 hover:underline dark:text-zinc-400"
        >
          Voltar
        </Link>
      </div>
      <div className="max-w-xl">
        <PrinterEditForm printerId={printer.id} initialValues={initialValues} />
      </div>
    </div>
  );
}
