import { notFound, redirect } from "next/navigation";
import Link from "next/link";
import { getCurrentUser } from "@/lib/auth/current-user";
import { withTenantContext } from "@/lib/db/tenant-client";
import { CustomerEditForm } from "./customer-edit-form";

interface PageProps {
  params: Promise<{ id: string }>;
}

export default async function CustomerDetailPage({ params }: PageProps) {
  const current = await getCurrentUser();
  if (!current) redirect("/login");

  const { id } = await params;

  const customer = await withTenantContext(current.companyId, (tx) =>
    tx.customer.findUnique({ where: { id } }),
  );
  if (!customer) notFound();

  const initialValues = {
    name: customer.name,
    document: customer.document ?? "",
    email: customer.email ?? "",
    phone: customer.phone ?? "",
    addressCity: customer.addressCity ?? "",
    addressState: customer.addressState ?? "",
  };

  return (
    <div className="flex flex-1 flex-col gap-4 px-6 py-8">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-semibold text-black dark:text-zinc-50">Editar cliente</h1>
        <Link
          href="/clientes"
          className="text-sm text-zinc-600 hover:underline dark:text-zinc-400"
        >
          Voltar
        </Link>
      </div>
      <div className="max-w-xl">
        <CustomerEditForm customerId={customer.id} initialValues={initialValues} />
      </div>
    </div>
  );
}
