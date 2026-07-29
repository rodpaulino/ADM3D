import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/current-user";
import { withTenantContext } from "@/lib/db/tenant-client";
import { CategoryList } from "./category-list";
import { NewCategoryForm } from "./new-category-form";

export default async function CategoriesPage() {
  const current = await getCurrentUser();
  if (!current) redirect("/login");

  const categories = await withTenantContext(current.companyId, (tx) =>
    tx.productCategory.findMany({
      orderBy: { name: "asc" },
      include: { _count: { select: { products: true } } },
    }),
  );

  const categoriesPlain = categories.map((category) => ({
    id: category.id,
    name: category.name,
    codePrefix: category.codePrefix,
    productsCount: category._count.products,
  }));

  return (
    <div className="flex flex-1 flex-col gap-6 px-6 py-8">
      <h1 className="text-xl font-semibold text-black dark:text-zinc-50">Categorias</h1>

      <div className="max-w-sm">
        <NewCategoryForm />
      </div>

      <CategoryList categories={categoriesPlain} />
    </div>
  );
}
