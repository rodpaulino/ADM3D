import { notFound, redirect } from "next/navigation";
import Link from "next/link";
import { getCurrentUser } from "@/lib/auth/current-user";
import { withTenantContext } from "@/lib/db/tenant-client";
import { ProductEditForm } from "./product-edit-form";
import { BomEditorSection } from "./bom-editor-section";
import { PhotoEditorSection } from "./photo-editor-section";
import { PricingPanel } from "./pricing-panel";

interface PageProps {
  params: Promise<{ id: string }>;
}

export default async function ProductDetailPage({ params }: PageProps) {
  const current = await getCurrentUser();
  if (!current) redirect("/login");

  const { id } = await params;

  const { product, categories, materials, printers, company } = await withTenantContext(
    current.companyId,
    async (tx) => {
      const product = await tx.product.findUnique({
        where: { id },
        include: {
          photos: { orderBy: { sortOrder: "asc" } },
          bomItems: {
            include: {
              material: {
                select: {
                  id: true,
                  manufacturer: true,
                  colorSpec: true,
                  unit: true,
                  purchasePrice: true,
                  totalQuantityPurchased: true,
                },
              },
            },
          },
        },
      });
      if (!product) {
        return { product: null, categories: [], materials: [], printers: [], company: null };
      }

      const [categories, materials, printers, company] = await Promise.all([
        tx.productCategory.findMany({
          orderBy: { name: "asc" },
          select: { id: true, name: true, codePrefix: true },
        }),
        tx.material.findMany({
          orderBy: { createdAt: "desc" },
          select: { id: true, manufacturer: true, colorSpec: true, unit: true },
        }),
        tx.printer.findMany({
          where: { isActive: true },
          orderBy: { name: "asc" },
          select: { id: true, name: true, powerKw: true, maintenanceCostPerHour: true },
        }),
        tx.company.findUnique({ where: { id: current.companyId } }),
      ]);

      return { product, categories, materials, printers, company };
    },
  );

  if (!product || !company) notFound();

  const productFormValues = {
    categoryId: product.categoryId,
    name: product.name,
    description: product.description ?? "",
    printTimeMinutes: String(product.printTimeMinutes),
    postProcessingTimeMinutes: String(product.postProcessingTimeMinutes),
    trackFinishedStock: product.trackFinishedStock,
    finishedStockQuantity: product.finishedStockQuantity.toString(),
  };

  const bomRows = product.bomItems.map((item) => ({
    materialId: item.materialId,
    quantityUsed: item.quantityUsed.toString(),
  }));

  const bomItemsForPricing = product.bomItems.map((item) => ({
    quantityUsed: item.quantityUsed.toString(),
    material: {
      purchasePrice: item.material.purchasePrice.toString(),
      totalQuantityPurchased: item.material.totalQuantityPurchased.toString(),
    },
  }));

  const photoUrls = product.photos.map((photo) => photo.url);

  const printersForPricing = printers.map((printer) => ({
    id: printer.id,
    name: printer.name,
    powerKw: printer.powerKw.toString(),
    maintenanceCostPerHour: printer.maintenanceCostPerHour.toString(),
  }));

  const companyForPricing = {
    kwhPrice: company.kwhPrice.toString(),
    makerHourlyRate: company.makerHourlyRate.toString(),
    defaultProfitMarginPct: company.defaultProfitMarginPct.toString(),
    defaultTaxPct: company.defaultTaxPct.toString(),
  };

  return (
    <div className="flex flex-1 flex-col gap-8 px-6 py-8 xl:flex-row">
      <div className="max-w-xl flex-1">
        <div className="mb-4 flex items-center justify-between">
          <div>
            <p className="font-mono text-xs text-zinc-500">{product.sku}</p>
            <h1 className="text-xl font-semibold text-black dark:text-zinc-50">
              Editar produto
            </h1>
          </div>
          <Link
            href="/produtos"
            className="text-sm text-zinc-600 hover:underline dark:text-zinc-400"
          >
            Voltar
          </Link>
        </div>
        <ProductEditForm
          productId={product.id}
          categories={categories}
          initialValues={productFormValues}
        />
      </div>

      <div className="flex max-w-md flex-1 flex-col gap-8">
        <div>
          <h2 className="mb-2 text-sm font-semibold text-black dark:text-zinc-50">
            Composicao (BOM)
          </h2>
          <BomEditorSection productId={product.id} initialItems={bomRows} materials={materials} />
        </div>
        <div>
          <h2 className="mb-2 text-sm font-semibold text-black dark:text-zinc-50">Fotos</h2>
          <PhotoEditorSection productId={product.id} initialUrls={photoUrls} />
        </div>
      </div>

      <div className="max-w-md flex-1">
        <h2 className="mb-2 text-sm font-semibold text-black dark:text-zinc-50">
          Precificacao
        </h2>
        <PricingPanel
          productId={product.id}
          printTimeMinutes={product.printTimeMinutes}
          postProcessingTimeMinutes={product.postProcessingTimeMinutes}
          printers={printersForPricing}
          company={companyForPricing}
          bomItems={bomItemsForPricing}
          initialDefaultPrinterId={product.defaultPrinterId}
          initialProfitMarginPct={product.profitMarginPct?.toString() ?? null}
          initialTaxPct={product.taxPct?.toString() ?? null}
          initialListPrice={product.listPrice?.toString() ?? null}
        />
      </div>
    </div>
  );
}
