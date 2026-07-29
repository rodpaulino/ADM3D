import { NextRequest, NextResponse } from "next/server";
import { requireCurrentUser } from "@/lib/auth/current-user";
import { withTenantContext } from "@/lib/db/tenant-client";
import { productCreateSchema } from "@/lib/validation/products";
import { formatSku } from "@/lib/products/sku";
import { assertMaterialsBelongToTenant } from "@/lib/db/validate-refs";
import { errorResponse } from "@/lib/api/errors";

export async function GET() {
  try {
    const current = await requireCurrentUser();
    const products = await withTenantContext(current.companyId, (tx) =>
      tx.product.findMany({
        orderBy: { createdAt: "desc" },
        include: {
          category: { select: { name: true, codePrefix: true } },
          _count: { select: { bomItems: true, photos: true } },
        },
      }),
    );
    return NextResponse.json({ products });
  } catch (err) {
    return errorResponse(err);
  }
}

export async function POST(request: NextRequest) {
  try {
    const current = await requireCurrentUser();
    const body = await request.json();
    const input = productCreateSchema.parse(body);

    const product = await withTenantContext(current.companyId, async (tx) => {
      await assertMaterialsBelongToTenant(
        tx,
        input.bomItems.map((item) => item.materialId),
      );

      // Incremento atomico do contador da categoria -> gera o SKU sem race condition entre
      // dois produtos concorrentes (ver prisma/schema.prisma: ProductCategory.lastSequence).
      const category = await tx.productCategory.update({
        where: { id: input.categoryId },
        data: { lastSequence: { increment: 1 } },
      });
      const sku = formatSku(category.codePrefix, category.lastSequence);

      const product = await tx.product.create({
        data: {
          companyId: current.companyId,
          categoryId: category.id,
          sku,
          name: input.name,
          description: input.description,
          printTimeMinutes: input.printTimeMinutes,
          postProcessingTimeMinutes: input.postProcessingTimeMinutes,
          trackFinishedStock: input.trackFinishedStock,
          finishedStockQuantity: String(input.finishedStockQuantity),
        },
      });

      if (input.bomItems.length > 0) {
        await tx.bomItem.createMany({
          data: input.bomItems.map((item) => ({
            companyId: current.companyId,
            productId: product.id,
            materialId: item.materialId,
            quantityUsed: String(item.quantityUsed),
          })),
        });
      }

      if (input.photoUrls.length > 0) {
        await tx.productPhoto.createMany({
          data: input.photoUrls.map((url, index) => ({
            companyId: current.companyId,
            productId: product.id,
            url,
            sortOrder: index,
          })),
        });
      }

      return product;
    });

    return NextResponse.json({ product }, { status: 201 });
  } catch (err) {
    return errorResponse(err);
  }
}
